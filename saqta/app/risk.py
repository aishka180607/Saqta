# Модель риска: вероятность ВПЧ высокого риска и 3 главных фактора (SHAP)
# Файл model.joblib создаёт ml/2_train.py

import joblib
import pandas as pd
import shap

saved = joblib.load("model.joblib")
model = saved["model"]               # откалиброванная модель, даёт вероятность
explainer_pipe = saved["explainer_model"]  # та же модель без калибровки, для SHAP
FEATURES = saved["features"]
HIGH_CUT = saved["high_cut"]         # выше этой вероятности = верхние 20% = высокий риск

explainer = shap.TreeExplainer(explainer_pipe[-1])

# как назвать признак для пользователя
LABELS = {
    "age": "Возраст",
    "bmi": "Индекс массы тела",
    "smoking": "Курение",
    "pregnancies": "Число беременностей",
    "hpv_vaccine": "Прививка от ВПЧ",
    "partners": "Число партнёров",
    "first_sex_age": "Возраст начала половой жизни",
}


def predict(answers):
    # answers = словарь признаков, пропущенный ответ = None
    row = pd.DataFrame([{f: answers.get(f) for f in FEATURES}], dtype=float)
    probability = float(model.predict_proba(row)[0, 1])
    return probability, probability >= HIGH_CUT


def top_factors(answers, n=3):
    row = pd.DataFrame([{f: answers.get(f) for f in FEATURES}], dtype=float)
    ready = explainer_pipe[:-1].transform(row)          # заполняем пропуски так же, как при обучении
    names = list(explainer_pipe[:-1].get_feature_names_out())
    values = explainer.shap_values(ready)[0]

    factors = []
    for feature in FEATURES:
        if answers.get(feature) is None:
            continue  # объясняем только то, на что женщина ответила
        value = values[names.index(feature)]
        factors.append((abs(value), feature, value))

    factors.sort(reverse=True)
    return [
        {"feature": f, "label": LABELS[f], "effect": "повышает" if v > 0 else "снижает"}
        for _, f, v in factors[:n]
    ]
