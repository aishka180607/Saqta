# Бэкенд Saqta (FastAPI)
# Запуск: python3 -m uvicorn main:app --host 0.0.0.0 --port 8000
#   GET  /health  - сервер жив?
#   POST /predict - анкета -> вероятность, 3 фактора, сегмент, год скрининга
#   POST /chat    - вопрос -> ответ ассистента

from datetime import date
from typing import Optional
from fastapi import FastAPI
from pydantic import BaseModel

import risk
import rules
import assistant
from language import detect_lang

app = FastAPI(title="Saqta")


class Profile(BaseModel):
    birth_year: int
    bmi: Optional[float] = None
    smoking: Optional[int] = None         # 0 никогда, 1 бросила, 2 курит
    pregnancies: Optional[int] = None
    hpv_vaccine: Optional[int] = None     # 1 да, 0 нет, None не знает
    partners: Optional[int] = None
    first_sex_age: Optional[int] = None
    last_screening_year: Optional[int] = None
    last_screening_result: Optional[str] = None  # "normal", "abnormal" или None
    diary: list[str] = []                 # даты с тревожными симптомами за 30 дней


class ChatRequest(BaseModel):
    question: str
    profile: Optional[Profile] = None


def evaluate(p: Profile):
    this_year = date.today().year
    age = this_year - p.birth_year

    answers = {
        "age": age,
        "bmi": p.bmi,
        "smoking": p.smoking,
        "pregnancies": p.pregnancies,
        "hpv_vaccine": p.hpv_vaccine,
        "partners": p.partners,
        "first_sex_age": p.first_sex_age,
    }
    probability, high_risk = risk.predict(answers)
    next_year = rules.next_screening_year(p.birth_year, this_year, p.last_screening_year)
    segment, reason = rules.choose_segment(
        age, this_year, next_year, high_risk, p.last_screening_year, p.last_screening_result, p.diary
    )
    return {
        "age": age,
        "probability": round(probability, 3),
        "high_risk": high_risk,
        "top_factors": risk.top_factors(answers),
        "segment": segment,
        "reason": reason,
        "next_screening_year": next_year,
        # подсказки приложению, какой текст показать при красном сегменте
        "diary_alarm": rules.count_alarm_days(p.diary) >= 2,
        "smear_abnormal": p.last_screening_result == "abnormal",
    }


@app.get("/health")
def health():
    return {"status": "ok", "assistant_model": assistant.llm is not None}


@app.post("/predict")
def predict(p: Profile):
    return evaluate(p)


SEGMENT_KK = {"зеленый": "жасыл", "желтый": "сары", "оранжевый": "қызғылт сары", "красный": "қызыл"}
FACTOR_KK = {
    "age": "жасы", "bmi": "дене салмағының индексі", "smoking": "темекі шегу", "pregnancies": "жүктілік саны",
    "hpv_vaccine": "АПВ екпесі", "partners": "серіктестер саны", "first_sex_age": "жыныстық өмірдің басталған жасы",
}


def profile_line(result, lang):
    # строка с данными женщины для ассистента, на языке вопроса
    # возраст и год скрининга считаем в коде: модель в арифметике ошибается
    if lang == "kk":
        factors = [FACTOR_KK[f["feature"]] for f in result["top_factors"]]
        line = f"Пайдаланушы деректері: сегмент - {SEGMENT_KK[result['segment']]}; жасы {result['age']}"
        if factors:
            line += "; негізгі факторлар: " + "; ".join(factors)
        if result["next_screening_year"]:
            line += f"; келесі скрининг: {result['next_screening_year']} жыл"
    else:
        factors = [f["label"].lower() for f in result["top_factors"]]
        line = f"Данные пользователя: сегмент - {result['segment']}; возраст {result['age']} лет"
        if factors:
            line += "; главные факторы: " + "; ".join(factors)
        if result["next_screening_year"]:
            line += f"; следующий скрининг: {result['next_screening_year']} год"
    return line + "."


@app.post("/chat")
def chat(req: ChatRequest):
    lang = detect_lang(req.question)
    user_info = None
    if req.profile:
        user_info = profile_line(evaluate(req.profile), lang)
    return assistant.answer(req.question, user_info, lang)
