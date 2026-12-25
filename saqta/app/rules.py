# Правила: график скрининга в Казахстане и выбор сегмента
# Правила важнее модели: тревожные симптомы и плохой результат мазка всегда дают красный

# скрининг бесплатно в год, когда исполняется 30, 34, 38, ... 74 (gov.kz)
SCREENING_AGES = list(range(30, 75, 4))


def next_screening_year(birth_year, this_year, last_screening_year=None):
    for age in SCREENING_AGES:
        year = birth_year + age
        if year < this_year:
            continue
        # если уже прошла скрининг в этом году, ищем следующий
        if last_screening_year is not None and year <= last_screening_year:
            continue
        return year
    return None  # старше 74 лет: программа не действует


def count_alarm_days(diary):
    # diary = даты за последние 30 дней, когда был тревожный симптом (какие симптомы тревожные, решает телефон, db.js)
    # считаем разные дни: две отметки за один вечер ещё не повтор
    return len(set(diary))


def choose_segment(age, this_year, next_year, high_risk, last_screening_year, last_result, diary):
    # красный: врач нужен сейчас
    if last_result == "abnormal":
        return "красный", "результат мазка с отклонениями: покажитесь гинекологу"
    if count_alarm_days(diary) >= 2:
        return "красный", "повторяются тревожные симптомы: покажитесь гинекологу"

    # давно ли был скрининг (4 года и больше или ни разу)
    long_ago = last_screening_year is None or this_year - last_screening_year >= 4
    in_program = 30 <= age <= 74

    # оранжевый: модель говорит "высокий риск" и скрининга давно не было
    if high_risk and long_ago:
        return "оранжевый", "риск выше, чем у большинства, и давно не было скрининга"

    # желтый: пора на скрининг
    if next_year == this_year or (in_program and long_ago):
        return "желтый", "пора пройти скрининг"

    # зеленый: всё по графику
    return "зеленый", "скрининг по графику, риск невысокий"
