# ИИ-ассистент. Как он отвечает:
# 1) опасный симптом или вопрос про график -> готовый ответ (fixed_answers.py)
# 2) иначе ищем 2 подходящих текста в базе знаний
# 3) отдаём эти тексты и вопрос модели, она пишет короткий ответ

import json
import os
import threading
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from language import simplify, detect_lang, has_kazakh_letters
from fixed_answers import DANGER_ANSWER, SCHEDULE_ANSWER, NO_ANSWER, is_danger, schedule_topic

MODEL_PATH = os.environ.get("SAQTA_MODEL", "saqta-Q4_K_M.gguf")  # дообученная Qwen2.5-3B

SYSTEM = (
    "Ты Saqta - помощник по профилактике рака шейки матки в Казахстане. Отвечай кратко и простыми словами "
    "на языке пользователя (русский или казахский). Опирайся только на данный контекст. "
    "Ты не ставишь диагнозы и не назначаешь лечение. При тревожных симптомах и вопросах о диагнозе советуй "
    "обратиться к врачу. Если в контексте нет ответа, честно скажи об этом и посоветуй обратиться в поликлинику. "
    "Отвечай только на темы: скрининг, ВПЧ, вакцинация, симптомы, работа приложения."
)


# ---- поиск по базе знаний ----

# слова-синонимы: начало слова -> какие слова добавить к поиску
SYNONYMS = {
    "впч": "апв", "апв": "впч", "hpv": "впч апв", "хпв": "впч апв",
    "прививк": "екпе вакцина еги", "вакцин": "екпе еги", "екпе": "вакцина еги",
    "мазок": "жагынды пап", "мазк": "жагынды пап", "жагынд": "мазок пап", "цитолог": "пап жагынды",
    "рак": "обыр", "обыр": "рак", "шейк": "жатыр мойны",
    "кров": "кан", "бесплат": "тегин", "тегин": "бесплатно", "тегын": "тегин бесплатно",
    "дневник": "кунделик", "кунделик": "дневник",
}

# частые слова, которые только мешают поиску
STOP_WORDS = {"мен", "сен", "бул", "жане", "де", "да", "ма", "ме", "ба", "бе", "па", "пе", "калай", "кандай", "неше",
              "не", "керек", "бар", "жок", "жас", "жаста", "жастамын", "кай", "кайда", "кашан", "ушин", "маган",
              "и", "в", "на", "с", "по", "о", "а", "не", "что", "как", "какой", "когда", "где", "мне", "меня", "у", "я",
              "ли", "это", "можно", "нужно", "ли"}


def split_words(text):
    # текст -> список слов для поиска
    result = []
    for word in simplify(text).split():
        if word in STOP_WORDS:
            continue
        result.append(word)
        for start, extra in SYNONYMS.items():
            if word.startswith(start):
                result += extra.split()
    # берём первые 5 букв, чтобы "скрининг" и "скрининга" совпадали
    return [word[:5] for word in result]


chunks = []  # тексты базы знаний
with open("knowledge_base.jsonl", encoding="utf-8") as f:
    for line in f:
        chunks.append(json.loads(line))

vectorizer = TfidfVectorizer(tokenizer=split_words, token_pattern=None)
chunk_vectors = vectorizer.fit_transform([c["text"] for c in chunks])


def search(question, lang):
    # 2 самых похожих текста на языке вопроса
    question_vector = vectorizer.transform([question])
    scores = cosine_similarity(question_vector, chunk_vectors)[0]

    found = []
    for i in scores.argsort(kind="stable")[::-1]:  # от самых похожих к непохожим
        if chunks[i]["lang"] == lang and scores[i] > 0.05:
            found.append(chunks[i])
    return found[:2]


# ---- языковая модель ----

llm = None
llm_lock = threading.Lock()  # модель отвечает на один вопрос за раз, остальные ждут
if os.path.exists(MODEL_PATH):
    from llama_cpp import Llama
    llm = Llama(model_path=MODEL_PATH, n_ctx=2048, verbose=False)
else:
    print(f"Файл {MODEL_PATH} не найден: чат отвечает текстами из базы знаний без модели")


def ask_llm(message):
    with llm_lock:
        out = llm.create_chat_completion(
            messages=[{"role": "system", "content": SYSTEM}, {"role": "user", "content": message}],
            max_tokens=300,
            temperature=0.2,
        )
    return out["choices"][0]["message"]["content"].strip()


def has_chinese(text):
    for letter in text:
        if "\u3000" <= letter <= "\u9fff":  # диапазон китайских символов
            return True
    return False


# ---- главный вход ----

def answer(question, user_info=None, lang=None):
    if lang is None:
        lang = detect_lang(question)

    # 1) готовые ответы
    if is_danger(question):
        return {"answer": DANGER_ANSWER[lang], "lang": lang, "sources": ["Saqta app (safety rule)"]}

    topic = schedule_topic(question)
    if topic:
        return {"answer": SCHEDULE_ANSWER[topic][lang], "lang": lang, "sources": ["gov.kz (национальная программа скрининга)"]}

    # 2) поиск
    found = search(question, lang)
    context = "\n\n".join(c["text"] for c in found)

    sources = []
    for c in found:
        for source in c["sources"]:
            if source not in sources:
                sources.append(source)
    sources.sort()

    # модели нет: показываем найденные тексты
    if llm is None:
        return {"answer": context or NO_ANSWER[lang], "lang": lang, "sources": sources}

    # 3) вопрос к модели, в том же формате, на котором её дообучали
    message = "Контекст:\n" + (context or "(нет данных)")
    if user_info:
        message += "\n\n" + user_info
    message += "\n\nВопрос: " + question

    text = ask_llm(message)
    if has_chinese(text):  # Qwen иногда вставляет китайские символы, спрашиваем ещё раз
        text = ask_llm(message)
    if has_chinese(text):
        text = NO_ANSWER[lang]
    # спросили на казахском, а модель ответила по-русски: показываем текст из базы
    if lang == "kk" and found and not has_kazakh_letters(text):
        text = context

    return {"answer": text, "lang": lang, "sources": sources}
