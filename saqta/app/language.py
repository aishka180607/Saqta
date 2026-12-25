# Язык вопроса: русский или казахский, и подготовка текста к поиску слов

KK_LETTERS = "әғқңөұүһі"

# казахские буквы -> похожие русские (так пишут в чатах без казахской раскладки)
KK_TO_RU = {"ә": "а", "ғ": "г", "қ": "к", "ң": "н", "ө": "о", "ұ": "у", "ү": "у", "һ": "х", "і": "и"}

# латиница -> кириллица. Сначала пары букв, потом одиночные
LATIN_TO_RU = {
    "sh": "ш", "ch": "ч", "zh": "ж", "kh": "х", "ya": "я", "yu": "ю",
    "a": "а", "b": "б", "c": "с", "d": "д", "e": "е", "f": "ф", "g": "г", "h": "х", "i": "и", "j": "ж",
    "k": "к", "l": "л", "m": "м", "n": "н", "o": "о", "p": "п", "q": "к", "r": "р", "s": "с", "t": "т",
    "u": "у", "v": "в", "w": "у", "x": "х", "y": "й", "z": "з",
}

# частые казахские слова: по ним узнаём казахский, даже если он написан без спецбукв
KK_WORDS = {
    "ма", "ме", "ба", "бе", "па", "пе", "деген", "калай", "кайда", "канша", "кашан", "неше", "кандай", "керек",
    "жок", "жане", "бирак", "мен", "сен", "бул", "ол", "ушин", "туралы", "маган", "менде", "сизде", "тегин",
    "жас", "жаста", "жастамын", "емхана", "емханада", "кан", "кызым", "кызыма", "екпе", "екпеси", "айтшы",
    "бериниз", "болады", "бола", "ауырады", "кетти", "шыкты", "дегенимиз", "кимге", "неге", "енди", "жакын",
}


def has_kazakh_letters(text):
    for letter in KK_LETTERS:
        if letter in text.lower():
            return True
    return False


def simplify(text):
    # "Скрининг тегін бе?" -> "скрининг тегин бе"
    # маленькие буквы, без спецбукв, латиницы и знаков препинания
    text = text.lower().replace("ё", "е")
    for latin, russian in LATIN_TO_RU.items():
        text = text.replace(latin, russian)
    for kazakh, russian in KK_TO_RU.items():
        text = text.replace(kazakh, russian)

    result = ""
    for letter in text:
        if letter.isalnum():
            result += letter
        else:
            result += " "
    return " ".join(result.split())  # убираем лишние пробелы


def detect_lang(text):
    if has_kazakh_letters(text):
        return "kk"
    for word in simplify(text).split():
        if word in KK_WORDS:
            return "kk"
    return "ru"


def has_any(text, parts):
    # есть ли в тексте хотя бы один кусок из списка
    for part in parts:
        if part in text:
            return True
    return False
