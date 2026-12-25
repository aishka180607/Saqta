# Шаг 3. Проверяем модель из США на женщинах из Казахстана
# Данные: Aimagambetova G. et al., Nazarbayev University, Zenodo, DOI 10.5281/zenodo.4600664 (CC BY 4.0)
# 758 пациенток гинекологических центров 5 городов, анализ на те же 14 типов ВПЧ

import pandas as pd
import numpy as np
import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt

from sklearn.model_selection import StratifiedKFold, cross_val_predict
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.calibration import calibration_curve
from sklearn.metrics import roc_auc_score, brier_score_loss

HR_TYPES = [16, 18, 31, 33, 35, 39, 45, 51, 52, 56, 58, 59, 66, 68]

saved = joblib.load("../app/model.joblib")
model = saved["model"]
features = saved["features"]

kz = pd.read_stata("combined soc_gen.dta", convert_categoricals=False)
# оставляем женщин, у которых есть и анкета (_merge == 3), и анализ на все 14 типов
hpv_cols = [f"HPV{t}" for t in HR_TYPES]
kz = kz[(kz["_merge"] == 3) & kz[hpv_cols].notna().all(axis=1)]


def num(col):
    return pd.to_numeric(kz[col], errors="coerce")


X = pd.DataFrame()
X["age"] = num("age")
X["bmi"] = num("bmi")
X["smoking"] = num("smoke") * 2          # в анкете только да/нет: да = курит сейчас (2)
X["pregnancies"] = num("pregnancy")
X["hpv_vaccine"] = np.nan                 # не спрашивали
X["partners"] = np.nan                    # не спрашивали
X["first_sex_age"] = num("sexlife")
X = X[features]

y = (kz[hpv_cols] == 1).any(axis=1).astype(int)

print("женщин:", len(X), "| доля с ВПЧ высокого риска:", round(y.mean(), 3))

# 1) модель из США как есть
p = model.predict_proba(X)[:, 1]
auc_us = roc_auc_score(y, p)
print(f"\n1) Модель из США как есть: ROC-AUC {auc_us:.3f}, Brier {brier_score_loss(y, p):.3f}")
print(f"   средняя предсказанная вероятность {p.mean():.3f}, на самом деле {y.mean():.3f}")

# 2) перекалибровка: оставляем модель, но подгоняем вероятности под Казахстан
# (на 5 частях, чтобы не проверять на тех же женщинах, на которых подгоняли)
cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
logit = np.log(p / (1 - p)).reshape(-1, 1)
p_recal = cross_val_predict(LogisticRegression(), logit, y, cv=cv, method="predict_proba")[:, 1]
print(f"\n2) После перекалибровки: ROC-AUC {roc_auc_score(y, p_recal):.3f}, Brier {brier_score_loss(y, p_recal):.3f}")
print(f"   средняя предсказанная вероятность {p_recal.mean():.3f}")

# 3) для сравнения: простая модель, обученная только на казахстанских данных
kz_features = ["age", "bmi", "smoking", "pregnancies", "first_sex_age"]
local = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression())
p_local = cross_val_predict(local, X[kz_features], y, cv=cv, method="predict_proba")[:, 1]
print(f"\n3) Модель только на данных Казахстана: ROC-AUC {roc_auc_score(y, p_local):.3f}")

# по возрасту
print("\nROC-AUC модели из США по возрасту:")
for lo, hi in [(18, 29), (30, 39), (40, 49), (50, 69)]:
    part = X["age"].between(lo, hi)
    print(f"  {lo}-{hi}: {roc_auc_score(y[part], p[part]):.3f} (женщин {part.sum()}, с ВПЧ {y[part].mean():.2f})")

# график калибровки
plt.figure(figsize=(5, 4))
for probs, label in [(p, "модель из США"), (p_recal, "после перекалибровки")]:
    frac, mean_p = calibration_curve(y, probs, n_bins=6, strategy="quantile")
    plt.plot(mean_p, frac, "o-", label=label)
plt.plot([0, 0.7], [0, 0.7], "--", color="gray", label="идеально")
plt.xlabel("предсказанная вероятность")
plt.ylabel("реальная доля с ВПЧ")
plt.title("Калибровка на женщинах Казахстана")
plt.legend()
plt.tight_layout()
plt.savefig("results/kz_calibration.png", dpi=150)
print("\nграфик: results/kz_calibration.png")
