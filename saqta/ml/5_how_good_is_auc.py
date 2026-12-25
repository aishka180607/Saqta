# Шаг 5. Почему ROC-AUC около 0.68 и поможет ли больше данных
# 1) кривая обучения: как качество зависит от числа женщин в обучении
# 2) что даёт модель на практике: доля женщин с ВПЧ по децилям риска

import pandas as pd
import numpy as np
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split, StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from xgboost import XGBClassifier

SEED = 42
FEATURES = ["age", "bmi", "smoking", "pregnancies", "hpv_vaccine", "partners", "first_sex_age"]

data = pd.read_csv("nhanes_hpv.csv")
X, y = data[FEATURES], data["hr_hpv"]
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)


def model():
    return make_pipeline(
        SimpleImputer(strategy="median", add_indicator=True),
        XGBClassifier(n_estimators=300, learning_rate=0.05, max_depth=2, min_child_weight=5,
                      eval_metric="logloss", scale_pos_weight=3, random_state=SEED, n_jobs=2),
    )


# ---- 1) кривая обучения ----
# для каждого размера берём 10 случайных подвыборок и усредняем, иначе результат зависит от удачи
sizes = [1500, 3000, 4500, 6000, 7478]
scores = []
for size in sizes:
    aucs = []
    for seed in range(10):
        X_part = X_train.sample(size, random_state=seed)
        y_part = y_train.loc[X_part.index]
        auc = cross_val_score(model(), X_part, y_part, scoring="roc_auc", cv=cv).mean()
        aucs.append(auc)
    scores.append(np.mean(aucs))
    print(f"обучение на {size} женщинах: ROC-AUC {scores[-1]:.3f}")

# ---- 2) что модель даёт на практике ----
fitted = model().fit(X_train, y_train)
p = fitted.predict_proba(X_test)[:, 1]
y_test = y_test.values

# делим женщин на 10 групп по риску и смотрим, у скольких в группе есть ВПЧ
decile = pd.qcut(p, 10, labels=False) + 1
by_decile = pd.Series(y_test).groupby(decile).mean()

top20 = y_test[p >= np.quantile(p, 0.80)].mean()
bottom20 = y_test[p <= np.quantile(p, 0.20)].mean()

lines = ["Кривая обучения (ROC-AUC на кросс-валидации, среднее по 10 подвыборкам):"]
for size, auc in zip(sizes, scores):
    lines.append(f"  {size} женщин: {auc:.3f}")
lines.append("")
lines.append("Доля женщин с ВПЧ по группам риска (тест):")
lines.append(f"  верхние 20% по риску: {top20:.1%}")
lines.append(f"  нижние 20% по риску:  {bottom20:.1%}")
lines.append(f"  в среднем:            {y_test.mean():.1%}")
lines.append(f"  разница между верхними и нижними 20%: в {top20 / bottom20:.1f} раза")

report = "\n".join(lines)
print("\n" + report)
with open("results/auc_explained.txt", "w", encoding="utf-8") as f:
    f.write(report + "\n")

# ---- графики ----
fig, ax = plt.subplots(1, 2, figsize=(11, 4))
ax[0].plot(sizes, scores, "o-")
ax[0].set_xlabel("женщин в обучении")
ax[0].set_ylabel("ROC-AUC (кросс-валидация)")
ax[0].set_title("Кривая обучения: рост медленный")
ax[0].set_ylim(0.6, 0.75)
ax[0].grid(alpha=0.3)

ax[1].bar(by_decile.index, by_decile.values)
ax[1].axhline(y_test.mean(), color="gray", linestyle="--", label=f"в среднем {y_test.mean():.0%}")
ax[1].set_xlabel("группа риска (1 = ниже всех, 10 = выше всех)")
ax[1].set_ylabel("доля с ВПЧ")
ax[1].set_title("ВПЧ по группам риска")
ax[1].legend()
plt.tight_layout()
plt.savefig("results/auc_explained.png", dpi=150)
print("\nграфик: results/auc_explained.png")
