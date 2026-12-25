# Шаг 4. Исследовательская модель на NHIS 2019 и 2022 (США): был ли у женщины рак шейки матки
# Это первый вариант проекта. Он показывает, почему для продукта мы перешли на модель ВПЧ:
#   - случаев мало (около 1%), диагноз со слов самой женщины;
#   - связь с прививкой исчезает после поправки на возраст.
# Файлы: nhis_adult19.csv и nhis_adult22.csv (CDC, NHIS, adult sample, оставлены только нужные столбцы)

import pandas as pd
import numpy as np
import statsmodels.api as sm
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split, StratifiedKFold, GridSearchCV
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import roc_auc_score, average_precision_score, recall_score, precision_score, roc_curve
from xgboost import XGBClassifier

SEED = 42
COLUMNS = ["SEX_A", "AGEP_A", "CANEV_A", "CERVICAN_A", "SHTHPV_A", "SMKCIGST_A", "BMICAT_A", "MARSTAT_A",
           "RATCAT_A", "NOTCOV_A", "HISPALLP_A", "REGION", "URBRRL", "PHSTAT_A", "PCNTKIDS_A", "EDUC_A", "EDUCP_A"]

parts = []
for year in [2019, 2022]:
    d = pd.read_csv(f"nhis_adult{str(year)[2:]}.csv", usecols=lambda c: c in COLUMNS)
    d["year"] = year
    # образование в 2019 и 2022 называется по-разному
    d["educ"] = d["EDUC_A"] if "EDUC_A" in d else d["EDUCP_A"]
    parts.append(d)
data = pd.concat(parts, ignore_index=True)

# женщины 18-64 лет
data = data[(data["SEX_A"] == 2) & data["AGEP_A"].between(18, 64)].copy()

# ответ: 1 = врач когда-либо говорил, что у неё рак шейки матки
# 0 = рака не было вообще или был другой рак; отказ / не знает = убираем
data["cervical_cancer"] = np.where(data["CERVICAN_A"] == 1, 1,
                          np.where((data["CANEV_A"] == 2) | (data["CERVICAN_A"] == 2), 0, np.nan))
data = data.dropna(subset=["cervical_cancer"])
y = data["cervical_cancer"].astype(int)
print("женщин:", len(data), "| случаев рака шейки матки:", y.sum(), f"({y.mean():.2%})")

# ---- признаки ----
# 7, 8, 9 (97, 98, 99) = отказ / не установлено / не знает -> пропуск
def clean(col, bad=(7, 8, 9)):
    return data[col].where(~data[col].isin(bad))

X = pd.DataFrame(index=data.index)
X["age"] = data["AGEP_A"]
X["hpv_vaccine"] = clean("SHTHPV_A").map({1: 1, 2: 0})
X["smoking"] = clean("SMKCIGST_A", (5, 9)).map({1: 2, 2: 2, 3: 1, 4: 0})  # 0 никогда, 1 бросила, 2 курит
X["year_2022"] = (data["year"] == 2022).astype(int)
X["kids_in_home"] = data["PCNTKIDS_A"].where(data["PCNTKIDS_A"] < 9)
X["no_insurance"] = clean("NOTCOV_A").map({1: 1, 2: 0})
# образование: 0 школа и ниже, 1 колледж без степени, 2 бакалавр и выше
X["education"] = pd.cut(data["educ"].where(data["educ"] < 97), [-1, 4, 7, 20], labels=[0, 1, 2]).astype(float)

# категориальные признаки (американские: раса, регион и т.д.) -> по столбцу на значение
categorical = {
    "bmi": clean("BMICAT_A", (9,)),
    "marital": clean("MARSTAT_A", (9,)),
    "income": data["RATCAT_A"].where(data["RATCAT_A"] < 98),
    "race": clean("HISPALLP_A", (97, 98, 99)),
    "region": data["REGION"],
    "urban": data["URBRRL"],
    "health": clean("PHSTAT_A"),
}
for name, col in categorical.items():
    X = X.join(pd.get_dummies(col, prefix=name, dummy_na=True, dtype=float))

# пропуски в числовых признаках: медиана + флажок
for col in ["hpv_vaccine", "smoking", "kids_in_home", "no_insurance", "education"]:
    X[col + "_missing"] = X[col].isna().astype(int)
    X[col] = X[col].fillna(X[col].median())

print("признаков:", X.shape[1])

# ---- 1) прививка и рак: без поправки и с поправкой на возраст ----
known = X["hpv_vaccine_missing"] == 0
crude = sm.Logit(y[known], sm.add_constant(X.loc[known, ["hpv_vaccine"]])).fit(disp=0)
adjusted = sm.Logit(y[known], sm.add_constant(X.loc[known, ["hpv_vaccine", "age"]])).fit(disp=0)


def odds_ratio(model):
    low, high = np.exp(model.conf_int().loc["hpv_vaccine"])
    return f"OR {np.exp(model.params['hpv_vaccine']):.2f} [95% ДИ {low:.2f}-{high:.2f}]"


lines = [
    f"Женщин 18-64: {len(data)}, случаев рака шейки матки: {y.sum()} ({y.mean():.2%})",
    "",
    "Прививка от ВПЧ и рак шейки матки (логистическая регрессия):",
    f"  без поправки:            {odds_ratio(crude)}",
    f"  с поправкой на возраст:  {odds_ratio(adjusted)}",
    f"  средний возраст привитых {X.loc[known & (X.hpv_vaccine == 1), 'age'].mean():.0f}, непривитых {X.loc[known & (X.hpv_vaccine == 0), 'age'].mean():.0f}",
    "",
]

# ---- 2) модели ----
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
ratio = (y_train == 0).sum() / (y_train == 1).sum()  # примерно 100 здоровых на 1 случай

models = {
    "LogReg": (make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000, class_weight="balanced")),
               {"logisticregression__C": [0.01, 0.1, 1]}),
    "RandomForest": (RandomForestClassifier(n_estimators=300, class_weight="balanced", random_state=SEED, n_jobs=-1),
                     {"max_depth": [4, 6], "min_samples_leaf": [20, 50]}),
    "XGBoost": (XGBClassifier(n_estimators=300, learning_rate=0.05, eval_metric="logloss", scale_pos_weight=ratio,
                              random_state=SEED, n_jobs=2),
                {"max_depth": [2, 3], "min_child_weight": [5, 20]}),
}

lines.append("Кросс-валидация (5 частей, 80% данных), ROC-AUC:")
best, test_probs = {}, {}
for name, (model, grid) in models.items():
    search = GridSearchCV(model, grid, scoring="roc_auc", cv=cv, n_jobs=1)
    search.fit(X_train, y_train)
    best[name] = search.best_estimator_
    test_probs[name] = search.best_estimator_.predict_proba(X_test)[:, 1]
    lines.append(f"  {name}: {search.best_score_:.3f}")

lines += ["", f"Тест (20%, {len(y_test)} женщин, {y_test.sum()} случаев):"]
for name, p in test_probs.items():
    top = p >= np.quantile(p, 0.90)  # "высокий риск" = верхние 10%
    lines.append(f"  {name}: ROC-AUC {roc_auc_score(y_test, p):.3f}, PR-AUC {average_precision_score(y_test, p):.3f} "
                 f"(наугад {y_test.mean():.3f}), верхние 10%: recall {recall_score(y_test, top):.2f}, "
                 f"precision {precision_score(y_test, top):.3f}")

# для сравнения: один только возраст (диагноз "когда-либо" копится с годами)
lines += ["", f"Только возраст: ROC-AUC {roc_auc_score(y_test, X_test['age']):.3f}"]

# ---- 3) только признаки, понятные в Казахстане (как в продукте) ----
kz_cols = ["age", "hpv_vaccine", "hpv_vaccine_missing", "smoking", "smoking_missing", "education", "education_missing"]
kz_cols += [c for c in X.columns if c.startswith(("bmi_", "marital_"))]
kz_model = XGBClassifier(n_estimators=300, learning_rate=0.05, eval_metric="logloss", scale_pos_weight=ratio,
                         max_depth=2, min_child_weight=20, random_state=SEED, n_jobs=2)
kz_model.fit(X_train[kz_cols], y_train)
p_kz = kz_model.predict_proba(X_test[kz_cols])[:, 1]
lines += ["", "Без американских признаков (раса, доход, страховка, регион):",
          f"  XGBoost: ROC-AUC {roc_auc_score(y_test, p_kz):.3f}, PR-AUC {average_precision_score(y_test, p_kz):.3f}"]

report = "\n".join(lines)
print(report)
with open("results/nhis_metrics.txt", "w", encoding="utf-8") as f:
    f.write(report + "\n")

# ---- график: ROC-кривые ----
plt.figure(figsize=(5, 4))
for name, p in test_probs.items():
    fpr, tpr, _ = roc_curve(y_test, p)
    plt.plot(fpr, tpr, label=f"{name}, AUC {roc_auc_score(y_test, p):.2f}")
plt.plot([0, 1], [0, 1], "--", color="gray", label="наугад")
plt.xlabel("доля ложных тревог")
plt.ylabel("доля найденных случаев")
plt.title("NHIS: рак шейки матки, тест")
plt.legend()
plt.tight_layout()
plt.savefig("results/nhis_roc.png", dpi=150)
print("\nграфик: results/nhis_roc.png")
