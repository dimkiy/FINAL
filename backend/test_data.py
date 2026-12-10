# Тестовые данные портала. Загружаются в main.py при каждом запуске сервера.
# У всех тестовых сотрудников пароль TEST_PASSWORD.
# Вход за CEO: ceo@ecology.ru / 1234

from datetime import date

TEST_PASSWORD = "1234"

# Сотрудники. id назначаются по порядку: первый в списке получает id 1 и т.д.
# Первый сотрудник — CEO
TEST_USERS = [
    {"name": "Андрей", "two_name": "Соколов", "role": "CEO", "job": "executive",
     "phone_number": "+79170000001", "email": "ceo@ecology.ru", "birth_day": date(1978, 4, 12)},
    {"name": "Мария", "two_name": "Кузнецова", "role": "CTO", "job": "engineering",
     "phone_number": "+79170000002", "email": "kuznetsova@ecology.ru", "birth_day": date(1985, 12, 14)},
    {"name": "Дмитрий", "two_name": "Иванов", "role": "senior_swe", "job": "engineering",
     "phone_number": "+79170000003", "email": "ivanov@ecology.ru", "birth_day": date(1990, 12, 20)},
    {"name": "Анна", "two_name": "Смирнова", "role": "swe", "job": "engineering",
     "phone_number": "+79170000004", "email": "smirnova@ecology.ru", "birth_day": date(1998, 1, 5)},
    {"name": "Олег", "two_name": "Попов", "role": "SRE", "job": "infrastructure",
     "phone_number": "+79170000005", "email": "popov@ecology.ru", "birth_day": date(1992, 7, 30)},
    {"name": "Елена", "two_name": "Васильева", "role": "PM", "job": "product",
     "phone_number": "+79170000006", "email": "vasileva@ecology.ru", "birth_day": date(1988, 2, 18)},
    {"name": "Ирина", "two_name": "Новикова", "role": "designer", "job": "design",
     "phone_number": "+79170000007", "email": "novikova@ecology.ru", "birth_day": date(1996, 9, 3)},
    {"name": "Сергей", "two_name": "Морозов", "role": "ml_engineer", "job": "data_ai",
     "phone_number": "+79170000008", "email": "morozov@ecology.ru", "birth_day": date(1994, 5, 25)},
]

# Заявки, которые ждут решения CEO, чтобы на защите было что одобрить
TEST_APPLICATIONS = [
    {"name": "Павел", "two_name": "Лебедев", "phone_number": "+79170000009",
     "email": "lebedev@ecology.ru", "birth_day": date(1999, 11, 8)},
]

# Отпуска: user_id — id сотрудника из TEST_USERS (по порядку, начиная с 1)
TEST_VACATIONS = [
    {"user_id": 2, "start_date": date(2026, 12, 22), "end_date": date(2027, 1, 9)},
    {"user_id": 3, "start_date": date(2027, 1, 12), "end_date": date(2027, 1, 25)},
    {"user_id": 4, "start_date": date(2026, 12, 28), "end_date": date(2027, 1, 8)},
    {"user_id": 5, "start_date": date(2027, 2, 2), "end_date": date(2027, 2, 15)},
    {"user_id": 6, "start_date": date(2027, 3, 9), "end_date": date(2027, 3, 22)},
    {"user_id": 7, "start_date": date(2027, 6, 1), "end_date": date(2027, 6, 28)},
    {"user_id": 8, "start_date": date(2027, 7, 5), "end_date": date(2027, 7, 18)},
    {"user_id": 1, "start_date": date(2027, 8, 2), "end_date": date(2027, 8, 15)},
]

# Документы: author_id — id сотрудника из TEST_USERS
TEST_DOCUMENTS = [
    {"name": "Правила внутреннего трудового распорядка",
     "content": "Рабочий день с 9:00 до 18:00, обед с 13:00 до 14:00.", "author_id": 1},
    {"name": "Положение об отпусках",
     "content": "Заявление на отпуск подаётся не позднее чем за 14 дней.", "author_id": 1},
    {"name": "Регламент код-ревью",
     "content": "Каждый pull request проверяют минимум два разработчика.", "author_id": 2},
    {"name": "Инструкция по охране труда",
     "content": "Перед началом работы проверьте исправность оборудования.", "author_id": 5},
]

# Категории Wiki. id назначаются по порядку, начиная с 1
TEST_WIKI_CATEGORIES = ["Для новичков", "Разработка", "HR и кадры"]

# Статьи Wiki: category_id — номер категории из TEST_WIKI_CATEGORIES (с 1),
# author_id — id сотрудника из TEST_USERS
TEST_WIKI_ARTICLES = [
    {"title": "Первый рабочий день",
     "content": "Получите пропуск на ресепшене и ноутбук у отдела инфраструктуры.",
     "category_id": 1, "author_id": 1},
    {"title": "Как оформить отпуск",
     "content": "Добавьте отпуск в графике на портале и согласуйте даты с руководителем.",
     "category_id": 1, "author_id": 6},
    {"title": "Настройка рабочего окружения",
     "content": "Установите Python 3.12, Git и доступ к корпоративному VPN.",
     "category_id": 2, "author_id": 3},
    {"title": "Правила работы с Git",
     "content": "Одна задача — одна ветка. Названия веток: feature/<номер задачи>.",
     "category_id": 2, "author_id": 2},
    {"title": "Больничный",
     "content": "Сообщите руководителю в первый день и пришлите номер электронного больничного.",
     "category_id": 3, "author_id": 1},
]
