# Быстрая проверка бэкенда без телефона: python3 test_api.py

from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

print(client.get("/health").json())

# 1) молодая некурящая, привита, прошла скрининг в этом году с нормальным результатом
low = {"birth_year": 1990, "smoking": 0, "hpv_vaccine": 1, "partners": 1, "first_sex_age": 22,
       "last_screening_year": 2026, "last_screening_result": "normal"}
r = client.post("/predict", json=low).json()
print("\nнизкий риск:", r)
assert r["segment"] == "зеленый"

# 2) курит, много партнёров, скрининга не было
high = {"birth_year": 1998, "smoking": 2, "partners": 15, "first_sex_age": 15, "hpv_vaccine": 0}
r = client.post("/predict", json=high).json()
print("\nвысокий риск:", r)
assert r["segment"] == "оранжевый"

# 3) те же ответы, но 2 тревожных симптома в дневнике -> красный
r = client.post("/predict", json={**low, "diary": ["2026-12-20", "2026-12-22"]}).json()
print("\nтревожные симптомы:", r["segment"], "-", r["reason"])
assert r["segment"] == "красный"

# 4) 36 лет, скрининга не было 5 лет -> пора на скрининг
r = client.post("/predict", json={"birth_year": 1990, "last_screening_year": 2021}).json()
print("\nдавно не было скрининга:", r["segment"], "| следующий год:", r["next_screening_year"])
assert r["segment"] in ("желтый", "оранжевый")

# 5) прошла скрининг -> сегмент меняется, срок через 4 года
r = client.post("/predict", json={"birth_year": 1992, "last_screening_year": 2026, "last_screening_result": "normal"}).json()
print("после скрининга:", r["segment"], "| следующий год:", r["next_screening_year"])

# 6) чат
r = client.post("/chat", json={"question": "Когда мне идти на скрининг?", "profile": {"birth_year": 1994}}).json()
print("\nчат:", r)

print("\nвсе проверки прошли")
