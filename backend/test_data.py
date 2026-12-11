from datetime import date

TEST_PASSWORD = "1234"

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

TEST_APPLICATIONS = [
    {"name": "Павел", "two_name": "Лебедев", "phone_number": "+79170000009",
     "email": "lebedev@ecology.ru", "birth_day": date(1999, 11, 8)},
]

TEST_VACATIONS = [
    {"user_id": 2, "start_date": date(2026, 12, 22), "end_date": date(2027, 1, 9)},
    {"user_id": 3, "start_date": date(2027, 1, 12), "end_date": date(2027, 1, 25)},
    {"user_id": 4, "start_date": date(2026, 12, 28), "end_date": date(2027, 1, 8)},
    {"user_id": 5, "start_date": date(2027, 2, 2), "end_date": date(2027, 2, 15)},
    {"user_id": 6, "start_date": date(2027, 3, 9), "end_date": date(2027, 3, 22)},
    {"user_id": 7, "start_date": date(2027, 6, 1), "end_date": date(2027, 6, 28)},
    {"user_id": 8, "start_date": date(2027, 7, 5), "end_date": date(2027, 7, 18)},
    {"user_id": 1, "start_date": date(2027, 8, 2), "end_date": date(2027, 8, 15)},
    {"user_id": 1, "start_date": date(2026, 5, 4), "end_date": date(2026, 5, 15)},
    {"user_id": 2, "start_date": date(2026, 7, 6), "end_date": date(2026, 7, 24)},
    {"user_id": 3, "start_date": date(2026, 3, 16), "end_date": date(2026, 3, 27)},
    {"user_id": 3, "start_date": date(2026, 9, 7), "end_date": date(2026, 9, 18)},
    {"user_id": 4, "start_date": date(2026, 6, 15), "end_date": date(2026, 6, 28)},
    {"user_id": 4, "start_date": date(2027, 5, 17), "end_date": date(2027, 5, 30), "status": "pending"},
    {"user_id": 5, "start_date": date(2026, 8, 10), "end_date": date(2026, 8, 23)},
    {"user_id": 5, "start_date": date(2027, 9, 13), "end_date": date(2027, 9, 24), "status": "rejected"},
    {"user_id": 6, "start_date": date(2026, 4, 20), "end_date": date(2026, 4, 30)},
    {"user_id": 6, "start_date": date(2026, 10, 12), "end_date": date(2026, 10, 25)},
    {"user_id": 7, "start_date": date(2026, 2, 9), "end_date": date(2026, 2, 20)},
    {"user_id": 7, "start_date": date(2026, 8, 24), "end_date": date(2026, 9, 4)},
    {"user_id": 8, "start_date": date(2026, 11, 2), "end_date": date(2026, 11, 13)},
    {"user_id": 8, "start_date": date(2027, 10, 4), "end_date": date(2027, 10, 15), "status": "pending"},
]

TEST_DOCUMENTS = [
    {"name": "Правила внутреннего трудового распорядка", "category": "Кадры",
     "content": "Рабочий день с 9:00 до 18:00, обед с 13:00 до 14:00.", "author_id": 1},
    {"name": "Положение об отпусках", "category": "Кадры",
     "content": "Заявление на отпуск подаётся не позднее чем за 14 дней.", "author_id": 1},
    {"name": "Регламент код-ревью", "category": "Регламенты",
     "content": "Каждый pull request проверяют минимум два разработчика.", "author_id": 2},
    {"name": "Инструкция по охране труда", "category": "Регламенты",
     "content": "Перед началом работы проверьте исправность оборудования.", "author_id": 5},
]

TEST_WIKI_CATEGORIES = ["Для новичков", "Разработка", "HR и кадры"]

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


# image — путь к картинке во frontend2 (иллюстрации лежат в frontend2/news)
TEST_POSTS = [
    {"name": "Запустили новый портал", "author_id": 1, "hours_ago": 400, "image": "news/portal.svg",
     "description": "Коллеги, теперь у нас есть единый портал: справочник сотрудников, график отпусков, документы и база знаний в одном месте.\n\nЧто уже работает:\n— поиск по людям, документам и статьям;\n— график отпусков с согласованием у руководителя;\n— избранное, чтобы нужные регламенты всегда были под рукой.\n\nДелитесь новостями в ленте — кнопка «Добавить» есть у каждого сотрудника."},
    {"name": "Итоги замеров за ноябрь", "author_id": 8, "hours_ago": 260, "image": "news/air.svg",
     "description": "Обработали данные с 12 станций мониторинга. Показатели по воздуху в среднем стали лучше на 8%, а по взвешенным частицам PM2.5 — на 11%.\n\nЛучший результат у станции на Набережной: впервые за год ни одного превышения. Хуже всего пока в промзоне «Северная» — туда в декабре выедет мобильная лаборатория.\n\nПолный отчёт с графиками лежит в разделе «Документы»."},
    {"name": "Высадили 300 деревьев в Заречном парке", "author_id": 6, "hours_ago": 190, "image": "news/trees.svg",
     "description": "В субботу 46 сотрудников вместе с жителями района высадили 300 саженцев: клёны, липы и сосны. Каждое дерево получило бирку с QR-кодом — по нему можно следить, как оно растёт.\n\nСпасибо всем, кто пришёл! Весной проведём ещё одну акцию, следите за новостями."},
    {"name": "Новая мобильная лаборатория", "author_id": 5, "hours_ago": 120, "image": "news/lab.svg",
     "description": "Получили вторую мобильную лабораторию. Внутри — газоанализаторы, пробоотборники для воды и почвы и метеостанция. Данные сразу уходят на сервер, так что результаты видно уже через 15 минут после замера.\n\nЗаявки на выезд принимает инфраструктурный отдел, шаблон заявки есть в «Документах»."},
    {"name": "Качество воды в реке Светлой", "author_id": 3, "hours_ago": 72, "image": "news/water.svg",
     "description": "Сделали весенний и осенний срезы по шести точкам вдоль реки. Содержание нефтепродуктов снизилось почти вдвое по сравнению с прошлым годом, кислородный режим в норме.\n\nОтдельное спасибо команде Дмитрия: пробы отбирали в дождь и успели всё за два дня."},
    {"name": "Обучение: работа с газоанализатором", "author_id": 2, "hours_ago": 40, "image": "news/training.svg",
     "description": "16 декабря в 11:00 в переговорной «Лес» пройдёт практическое занятие по новым газоанализаторам. Разберём калибровку, типовые ошибки и выгрузку данных на портал.\n\nЗанятие обязательно для всех, кто выезжает на замеры. Записаться можно у Марии Кузнецовой."},
    {"name": "Добро пожаловать в команду!", "author_id": 6, "hours_ago": 20, "image": "news/team.svg",
     "description": "В этом месяце к нам присоединились пять новых коллег: два эколога-аналитика, инженер по данным, дизайнер и специалист по охране труда.\n\nЗагляните в «Сотрудников», чтобы познакомиться, а новичкам советуем начать со статьи «Первый рабочий день» в базе знаний."},
    {"name": "Новогодний корпоратив", "author_id": 6, "hours_ago": 3, "image": "news/party.svg",
     "description": "Корпоратив пройдёт 25 декабря в 18:00 в лофте «Оранжерея». В программе — живая музыка, награждение лучших сотрудников года и розыгрыш подарков.\n\nЖдём всех! Пожелания по программе и меню пишите мне в личные сообщения до 20 декабря."},
]
