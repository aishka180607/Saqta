# Сборка данных для дообучения ассистента
# Вход: kb.py, qa_data.py, qa_more.py, qa_fix.py, qa_kk.py, qa_shala.py
# Выход: qa_train.jsonl, qa_val.jsonl, ../app/knowledge_base.jsonl
# Для нашей модели были ещё 400 пар переводов (translation_pairs.jsonl). Их нет в репозитории, без них скрипт тоже работает

import json, random, os, sys
from collections import Counter, defaultdict
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kb import KB, SRC, SYSTEM
from qa_data import QA
from qa_more import PARA, NEW, MULTI
from qa_fix import FIX
from qa_kk import KK
from qa_shala import SHALA

random.seed(42)
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = HERE
PAIRS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "translation_pairs.jsonl")

# русский кусок базы знаний -> казахский
RU2KK = {
    "screening_kz": "screening_kk", "pap": "pap_kk", "hpv_test": "hpv_test_kk", "hpv_cause": "hpv_kk",
    "hpv_positive": "positive_kk", "vaccine_kz": "vaccine_kk", "vaccine_general": "vaccine_general_kk",
    "symptoms": "symptoms_kk", "urgent": "urgent_kk", "risk": "risk_kk", "stats_kz": "stats_kk",
    "curable": "curable_kk", "who_targets": "who_targets_kk", "segments": "segments_kk",
    "app_model": "app_model_kk", "app_diary": "app_diary_kk", "app_privacy": "app_kk",
}

# казахский без спецбукв: так часто пишут в чатах
NOLET = str.maketrans("әғқңөұүһіӘҒҚҢӨҰҮҺІ", "агкноуухиАГКНОУУХИ")

# ---- база знаний для поиска (RAG) ----
with open(os.path.join(HERE, "../app/knowledge_base.jsonl"), "w", encoding="utf-8") as f:
    for cid, (lang, src, text) in KB.items():
        srcs = [SRC.get(s.strip(), s.strip()) for s in src.split(";")]
        f.write(json.dumps({"id": cid, "lang": lang, "sources": srcs, "text": text}, ensure_ascii=False) + "\n")

by_lang = {l: [k for k, v in KB.items() if v[0] == l] for l in ("ru", "kk")}


def make_user(lang, q, chunk_ids, extra):
    ids = list(chunk_ids)
    for c in ids:
        assert c in KB, c
    # в 30% примеров добавляем лишний кусок, чтобы модель училась его игнорировать
    if ids and random.random() < 0.3:
        pool = [c for c in by_lang[lang] if c not in ids]
        ids.append(random.choice(pool))
        random.shuffle(ids)
    ctx = "\n\n".join(KB[c][2] for c in ids) if ids else "(нет данных)"
    parts = [f"Контекст:\n{ctx}"]
    if extra:
        parts.append(extra)
    parts.append(f"Вопрос: {q}")
    return "\n\n".join(parts)


rows = []  # lang, category, group, q, messages


def add(lang, cat, group, q, a, ids, extra, kind="qa"):
    rows.append({"lang": lang, "category": cat, "group": group, "q": q, "kind": kind, "messages": [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": make_user(lang, q, ids, extra)},
        {"role": "assistant", "content": a}]})


# 1) исходные примеры с исправленными ответами про сегменты
for src, items in (("QA", QA), ("NEW", NEW)):
    for i, (lang, cat, q, a, ids, extra) in enumerate(items):
        key = f"{src}{i}"
        a = FIX.get(key, a)
        group = (src, i)
        add(lang, cat, group, q, a, ids, extra)
        for pq in PARA.get(q, []):
            add(lang, cat, group, pq, a, ids, extra)

        # 2) казахская версия русского примера - в той же группе (чтобы не было утечки между train и val)
        if lang == "ru" and key in KK:
            q_kk, a_kk, extra_kk, para_kk = KK[key]
            ids_kk = [RU2KK[c] for c in ids]
            add("kk", cat, group, q_kk, a_kk, ids_kk, extra_kk)
            for pq in para_kk:
                add("kk", cat, group, pq, a_kk, ids_kk, extra_kk)
            # тот же вопрос без казахских букв, ответ остаётся грамотным
            add("kk", cat, group, q_kk.translate(NOLET), a_kk, ids_kk, extra_kk, kind="nolet")

        # у исходных казахских вопросов тоже делаем вариант без спецбукв
        if lang == "kk":
            add("kk", cat, group, q.translate(NOLET), a, ids, extra, kind="nolet")

# 3) смешанные вопросы (шала), ответ на грамотном казахском
for j, (cat, q, a, ids, extra) in enumerate(SHALA):
    add("kk", cat, ("shala", j), q, a, ids, extra, kind="shala")

# 4) диалоги из двух вопросов
for k, (lang, cat, hist, q2, a2, ids2) in enumerate(MULTI):
    msgs = [{"role": "system", "content": SYSTEM}]
    for (q1, a1, ids1) in hist:
        msgs.append({"role": "user", "content": make_user(lang, q1, ids1, None)})
        msgs.append({"role": "assistant", "content": a1})
    msgs.append({"role": "user", "content": make_user(lang, q2, ids2, None)})
    msgs.append({"role": "assistant", "content": a2})
    rows.append({"lang": lang, "category": cat, "group": ("m", k), "q": q2, "kind": "multi", "messages": msgs})

# ---- train / val по группам, со стратификацией по (язык, категория) ----
groups = defaultdict(set)
for r in rows:
    groups[(r["lang"], r["category"])].add(r["group"])
val_groups = set()
for key, gs in sorted(groups.items()):
    gs = sorted(gs)
    if len(gs) >= 4:
        n = max(1, round(len(gs) * 0.12))
        val_groups.update(random.sample(gs, n))
val = [r for r in rows if r["group"] in val_groups]
val_q = {r["q"] for r in val}
# одинаковый вопрос мог попасть в разные группы (например, похожий казахский пример) - убираем его из train
train = [r for r in rows if r["group"] not in val_groups and r["q"] not in val_q]
# русских примеров теперь меньше казахских - повторяем их дважды, чтобы русский не стал хуже
train += [r for r in train if r["lang"] == "ru"]

# 5) пары переводов, набор собран мной (KazParC, отзывы kino.kz, примеры знакомых) - только в train
# они учат модель писать и понимать казахский; формат и системный промпт у них свои
want = {"ru>kk": 220, "chat>kk": 60, "kk>ru:nolet": 50, "chat>ru:nolet": 20, "shala": 30, "kk>ru": 20}
pool = defaultdict(list)
if os.path.exists(PAIRS):
    for line in open(PAIRS, encoding="utf-8"):
        r = json.loads(line)
        if r["kind"] in want:
            pool[r["kind"]].append(r)
translations = []
for kind, n in want.items():
    for r in random.sample(pool[kind], min(n, len(pool[kind]))):
        translations.append({"lang": "kk", "category": "translation", "kind": kind, "messages": r["messages"]})
train += translations

random.shuffle(train)
random.shuffle(val)
for name, data in (("qa_train.jsonl", train), ("qa_val.jsonl", val)):
    with open(f"{OUT}/{name}", "w", encoding="utf-8") as f:
        for r in data:
            f.write(json.dumps({"messages": r["messages"]}, ensure_ascii=False) + "\n")

print("кусков базы знаний:", len(KB))
print("примеров Saqta:", len(rows), "| train:", len(train) - len(translations), "+ переводов", len(translations), "| val:", len(val))
print("train по языкам (без переводов):", dict(Counter(r["lang"] for r in train if r["category"] != "translation")))
print("train по типам:", dict(Counter(r["kind"] for r in train)))
print("val по языкам:", dict(Counter(r["lang"] for r in val)))
tq = {r.get("q") for r in train if "q" in r}
vq = {r["q"] for r in val}
print("одинаковых вопросов в train и val:", len(tq & vq))
