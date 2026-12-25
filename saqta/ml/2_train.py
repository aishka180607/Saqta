# Шаг 2. Обучаем модель риска ВПЧ
# 1) делим данные: 80% обучение, 20% тест (тест трогаем один раз в конце)
# 2) сравниваем 3 модели кросс-валидацией на 5 частях
# 3) калибруем вероятности, проверяем на тесте, сохраняем model.joblib

import pandas as pd
import numpy as np
import joblib
import shap
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split, StratifiedKFold, GridSearchCV
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV, calibration_curve
from sklearn.metrics import roc_auc_score, average_precision_score, brier_score_loss, recall_score, f1_score, roc_curve
from xgboost import XGBClassifier

FEATURES = ["age", "bmi", "smoking", "pregnancies", "hpv_vaccine", "partners", "first_sex_age"]
SEED = 42

data = pd.read_csv("nhanes_hpv.csv")
X = data[FEATURES]
y = data["hr_hpv"]

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)

# пропуски заполняем медианой и добавляем флажок "ответа не было"
def imputer():
    return SimpleImputer(strategy="median", add_indicator=True)

# 3 модели: имя -> (модель, какие параметры перебираем)
models = {
    "LogReg": (
        make_pipeline(imputer(), StandardScaler(), LogisticRegression(max_iter=1000, class_weight="balanced")),
        {"logisticregression__C": [0.01, 0.1, 1]},
    ),
    "RandomForest": (
        make_pipeline(imputer(), RandomForestClassifier(n_estimators=300, class_weight="balanced", random_state=SEED, n_jobs=-1)),
        {"randomforestclassifier__max_depth": [4, 6, 8], "randomforestclassifier__min_samples_leaf": [20, 50]},
    ),
    "XGBoost": (
        make_pipeline(imputer(), XGBClassifier(n_estimators=300, learning_rate=0.05, eval_metric="logloss",
                                               scale_pos_weight=3, random_state=SEED, n_jobs=2)),
        {"xgbclassifier__max_depth": [2, 3, 4], "xgbclassifier__min_child_weight": [5, 20]},
    ),
}

# стратифицированная кросс-валидация: в каждой части та же доля больных
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)

results = {}
best = {}
for name, (pipe, grid) in models.items():
    search = GridSearchCV(pipe, grid, scoring="roc_auc", cv=cv, n_jobs=1)
    search.fit(X_train, y_train)
    results[name] = search.best_score_
    best[name] = search.best_estimator_
    print(f"{name}: ROC-AUC на кросс-валидации = {search.best_score_:.3f}, параметры {search.best_params_}")

# берём XGBoost: на кросс-валидации он не хуже остальных, и для него быстро считается SHAP
final = best["XGBoost"]

# калибровка: чтобы 0.30 значило "примерно у 30 из 100 таких женщин есть ВПЧ"
calibrated = CalibratedClassifierCV(final, method="sigmoid", cv=cv)
calibrated.fit(X_train, y_train)

# ---- проверка на тесте (один раз) ----
p_test = calibrated.predict_proba(X_test)[:, 1]

# порог "высокий риск" = верхние 20% по вероятности на обучающих данных
p_train = calibrated.predict_proba(X_train)[:, 1]
high_cut = float(np.quantile(p_train, 0.80))
pred_high = (p_test >= high_cut).astype(int)

roc_auc = roc_auc_score(y_test, p_test)
pr_auc = average_precision_score(y_test, p_test)
brier = brier_score_loss(y_test, p_test)
recall = recall_score(y_test, pred_high)
f1 = f1_score(y_test, pred_high)

# собираем отчёт построчно, потом печатаем и сохраняем в файл
lines = ["Кросс-валидация (5 частей, обучающие 80%):"]
for name, score in results.items():
    lines.append(f"  {name}: ROC-AUC {score:.3f}")
lines.append("")
lines.append("Тест (20%, один раз), XGBoost + калибровка:")
lines.append(f"  ROC-AUC  {roc_auc:.3f}")
lines.append(f"  PR-AUC   {pr_auc:.3f} (если угадывать наугад: {y_test.mean():.3f})")
lines.append(f"  Brier    {brier:.3f} (чем меньше, тем лучше)")
lines.append(f"  порог высокого риска {high_cut:.3f}: recall {recall:.3f}, F1 {f1:.3f}")
lines.append("")
lines.append("ROC-AUC по возрасту (справедливость):")
for low, high in [(18, 29), (30, 39), (40, 49), (50, 59)]:
    group = X_test["age"].between(low, high)
    auc = roc_auc_score(y_test[group], p_test[group])
    lines.append(f"  {low}-{high}: {auc:.3f} (женщин {group.sum()}, с ВПЧ {y_test[group].mean():.2f})")

report = "\n".join(lines)
print("\n" + report)
with open("results/metrics.txt", "w", encoding="utf-8") as f:
    f.write(report + "\n")

# ---- графики ----
fig, ax = plt.subplots(1, 2, figsize=(10, 4))
fpr, tpr, _ = roc_curve(y_test, p_test)
ax[0].plot(fpr, tpr, label=f"XGBoost, AUC {roc_auc:.2f}")
ax[0].plot([0, 1], [0, 1], "--", color="gray", label="наугад")
ax[0].set_xlabel("доля ложных тревог")
ax[0].set_ylabel("доля найденных с ВПЧ")
ax[0].set_title("ROC-кривая, тест NHANES")
ax[0].legend()
frac, mean_p = calibration_curve(y_test, p_test, n_bins=8, strategy="quantile")
ax[1].plot(mean_p, frac, "o-", label="модель")
ax[1].plot([0, 0.6], [0, 0.6], "--", color="gray", label="идеально")
ax[1].set_xlabel("предсказанная вероятность")
ax[1].set_ylabel("реальная доля с ВПЧ")
ax[1].set_title("Калибровка, тест NHANES")
ax[1].legend()
plt.tight_layout()
plt.savefig("results/roc_calibration.png", dpi=150)

# SHAP: какие признаки в среднем сильнее всего влияют
prepare = final[:-1]  # первый шаг: заполнение пропусков
xgb = final[-1]       # последний шаг: сама модель
X_test_ready = prepare.transform(X_test)
names = prepare.get_feature_names_out()
shap_values = shap.TreeExplainer(xgb).shap_values(X_test_ready)
plt.figure()
shap.summary_plot(shap_values, X_test_ready, feature_names=names, plot_type="bar", show=False)
plt.title("Важность признаков (SHAP)")
plt.tight_layout()
plt.savefig("results/shap_importance.png", dpi=150)

# ---- сохраняем всё, что нужно бэкенду ----
joblib.dump({
    "model": calibrated,      # даёт вероятность
    "explainer_model": final, # для SHAP (без калибровки)
    "features": FEATURES,
    "high_cut": high_cut,
}, "../app/model.joblib")
print("\nсохранено: ../app/model.joblib, results/")
