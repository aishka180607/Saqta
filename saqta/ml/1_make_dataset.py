# Шаг 1. Собираем таблицу из сырых файлов NHANES (США, 2007-2016)
# Одна строка = одна женщина 18-59 лет с анализом на ВПЧ
# Результат: nhanes_hpv.csv

import zipfile
import pandas as pd
import numpy as np

zipfile.ZipFile("nhanes.zip").extractall("nhanes")

DATA = "nhanes"
CYCLES = ["E", "F", "G", "H", "I"]  # E = 2007-2008, ..., I = 2015-2016

# 14 типов ВПЧ высокого риска
HR_TYPES = [16, 18, 31, 33, 35, 39, 45, 51, 52, 56, 58, 59, 66, 68]


def read(name, cycle):
    return pd.read_sas(f"{DATA}/{name}_{cycle}.xpt")


def first_existing(df, columns):
    # в разных годах один и тот же вопрос называется по-разному
    for c in columns:
        if c in df.columns:
            return df[c]
    return np.nan


rows = []
for cycle in CYCLES:
    demo = read("DEMO", cycle)
    hpv = read("HPVSWR", cycle)
    bmx = read("BMX", cycle)
    smq = read("SMQ", cycle)
    rhq = read("RHQ", cycle)
    imq = read("IMQ", cycle)
    sxq = read("SXQ", cycle)

    # склеиваем все файлы по номеру участника SEQN
    df = demo.merge(hpv, on="SEQN").merge(bmx, on="SEQN", how="left")
    for other in [smq, rhq, imq, sxq]:
        df = df.merge(other, on="SEQN", how="left")

    out = pd.DataFrame()
    out["age"] = df["RIDAGEYR"]
    out["sex"] = df["RIAGENDR"]  # 2 = женщина
    out["bmi"] = df["BMXBMI"]

    # курение: 0 никогда, 1 бросила, 2 курит сейчас
    smoked_100 = df["SMQ020"]   # выкурила 100 сигарет за жизнь: 1 да, 2 нет
    smoke_now = df["SMQ040"]    # курит сейчас: 1 каждый день, 2 иногда, 3 нет
    out["smoking"] = np.nan
    out.loc[smoke_now == 3, "smoking"] = 1
    out.loc[smoke_now.isin([1, 2]), "smoking"] = 2
    out.loc[smoked_100 == 2, "smoking"] = 0

    # беременности: если ни разу не была беременна, ставим 0
    ever_pregnant = df["RHQ131"]  # 1 да, 2 нет
    out["pregnancies"] = df["RHQ160"]
    out.loc[ever_pregnant == 2, "pregnancies"] = 0

    # прививка от ВПЧ: 1 да, 0 нет (7 и 9 = отказ / не знает)
    vac = first_existing(df, ["IMQ060", "IMQ040"])
    out["hpv_vaccine"] = vac.map({1: 1, 2: 0})

    # число партнёров-мужчин за жизнь
    out["partners"] = first_existing(df, ["SXD101", "SXQ101"])

    # возраст начала половой жизни
    out["first_sex_age"] = df["SXD031"]

    # ответ (target): 1 если найден хотя бы один тип высокого риска
    hpv_columns = [f"LBDR{t}" for t in HR_TYPES]
    out["hr_hpv"] = (df[hpv_columns] == 1).any(axis=1).astype(int)
    out["test_ok"] = df["LBDRPCR"].isin([1, 2])  # 3 = непригодный образец

    rows.append(out)

data = pd.concat(rows, ignore_index=True)

# оставляем женщин 18-59 с нормальным результатом анализа
data = data[(data["sex"] == 2) & (data["age"].between(18, 59)) & data["test_ok"]]
data = data.drop(columns=["sex", "test_ok"])

# коды 77, 99, 777, 999, 77777, 99999 = "отказ" или "не знаю" -> пропуск
data.loc[data["pregnancies"] > 30, "pregnancies"] = np.nan
data.loc[data["partners"] > 2000, "partners"] = np.nan
data.loc[data["first_sex_age"] > 59, "first_sex_age"] = np.nan

data.to_csv("nhanes_hpv.csv", index=False)

print("женщин:", len(data))
print("доля с ВПЧ высокого риска:", round(data["hr_hpv"].mean(), 3))
print("пропуски (доля):")
print(data.isna().mean().round(3))
