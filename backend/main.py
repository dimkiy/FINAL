from fastapi import FastAPI, HTTPException, status, UploadFile, Depends, Form
from typing import Annotated
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from enum import Enum
from datetime import date, datetime
import hashlib
import secrets
from pydantic import BaseModel, EmailStr, SecretStr, Field

app = FastAPI()

users = []
posts = []
applications = []  # заявки на регистрацию, ждут решения CEO
documents = []
vacations = []  # график отпусков
wiki_categories = []  # категории базы знаний
wiki_articles = []    # статьи базы знаний
wiki_history = []     # прошлые версии статей (история изменений)
tokens = {}  # токен входа -> id пользователя

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


# Пароли храним только в виде хеша с солью
def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    salt, digest = stored.split("$")
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return secrets.compare_digest(check, digest)


# Текущий пользователь по токену из заголовка Authorization: Bearer <токен>
def get_current_user(token: str = Depends(oauth2_scheme)):
    user = get_user_or_none(tokens.get(token))
    if user is not None:
        return user
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Нужно войти в систему",
        headers={"WWW-Authenticate": "Bearer"}
    )


# Функция проверки должности
def check_ceo(user: dict = Depends(get_current_user)):
    if user["role"] != "CEO":
        raise HTTPException(status_code=403, detail="Доступно только для CEO")
    return user


# Пользователь по id или None, если его нет (для подстановки имён в ответы)
def get_user_or_none(user_id: int):
    return next((u for u in users if u["id"] == user_id), None)


def find_user(user_id: int):
    user = get_user_or_none(user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="Пользователь не найден")
    return user


def find_vacation(vacation_id: int):
    for vacation in vacations:
        if vacation["id"] == vacation_id:
            return vacation
    raise HTTPException(status_code=404, detail="Отпуск не найден")

# Последний выданный id для каждого списка: "documents" -> 4 и т.д.
last_ids = {}


# Следующий id. Не повторяется даже после удаления, потому что счётчик только растёт
# (у len + 1 и max + 1 после удаления id могут повториться)
def next_id(name: str, items: list) -> int:
    last = max([last_ids.get(name, 0)] + [item["id"] for item in items])
    last_ids[name] = last + 1
    return last + 1


# Может ли пользователь менять/удалять запись: автор или CEO
def check_owner_or_ceo(item: dict, user: dict, what: str):
    if item["author_id"] != user["id"] and user["role"] != "CEO":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Изменять и удалять чужие {what} может только автор или CEO"
        )


def find_wiki_category(category_id: int):
    for category in wiki_categories:
        if category["id"] == category_id:
            return category
    raise HTTPException(status_code=404, detail="Категория не найдена")


def find_wiki_article(article_id: int):
    for article in wiki_articles:
        if article["id"] == article_id:
            return article
    raise HTTPException(status_code=404, detail="Статья не найдена")


def find_document(document_id: int):
    for document in documents:
        if document["id"] == document_id:
            return document
    raise HTTPException(status_code=404, detail="Документ не найден")


def find_application(application_id: int):
    for application in applications:
        if application["id"] == application_id and application["status"] == "pending":
            return application
    raise HTTPException(status_code=404, detail="Заявка не найдена")

class Position(str, Enum):
    CEO = "CEO"
    CTO = "CTO"
    GPM = "GPM"
    PM = "PM"
    DESIGNER = "designer"
    UX_RESEARCHER = "ux_researcher"
    EM = "EM"
    PRINCIPAL_SWE = "principal_swe"
    SENIOR_SWE = "senior_swe"
    SWE = "swe"
    SRE = "SRE"
    ML_ENGINEER = "ml_engineer"


POSITION_LABELS: dict[Position, str] = {
    Position.CEO: "Генеральный директор (CEO)",
    Position.CTO: "Технический директор (CTO)",
    Position.GPM: "Руководитель продуктового направления (GPM)",
    Position.PM: "Продакт-менеджер (PM)",
    Position.DESIGNER: "UI/UX Дизайнер",
    Position.UX_RESEARCHER: "UX-исследователь",
    Position.EM: "Руководитель разработки (Engineering Manager)",
    Position.PRINCIPAL_SWE: "Главный инженер-архитектор (Principal SWE)",
    Position.SENIOR_SWE: "Старший разработчик (Senior SWE)",
    Position.SWE: "Разработчик (Software Engineer)",
    Position.SRE: "Инженер надежности (SRE / DevOps)",
    Position.ML_ENGINEER: "ML-инженер / Data Scientist",
}


class Department(str, Enum):
    EXECUTIVE = "executive"
    ENGINEERING = "engineering"
    PRODUCT = "product"
    DESIGN = "design"
    QA = "qa"
    INFRASTRUCTURE = "infrastructure"
    DATA_AI = "data_ai"
    SECURITY = "security"
    MARKETING = "marketing"
    SALES = "sales"
    SUPPORT = "support"
    HR = "hr"
    FINANCE_LEGAL = "finance_legal"


DEPARTMENT_LABELS: dict[Department, str] = {
    Department.EXECUTIVE: "Руководство (Executive)",
    Department.ENGINEERING: "Разработка (Engineering)",
    Department.PRODUCT: "Продуктовый менеджмент (Product)",
    Department.DESIGN: "Дизайн и UX (Design)",
    Department.QA: "Тестирование и качество (QA)",
    Department.INFRASTRUCTURE: "Инфраструктура и DevOps (SRE)",
    Department.DATA_AI: "Данные и ИИ (Data & AI)",
    Department.SECURITY: "Информационная безопасность (InfoSec)",
    Department.MARKETING: "Маркетинг и рост (Marketing & Growth)",
    Department.SALES: "Продажи и развитие бизнеса (Sales & BizDev)",
    Department.SUPPORT: "Поддержка и клиентский успех (Support)",
    Department.HR: "HR и рекрутинг (People)",
    Department.FINANCE_LEGAL: "Финансы и юридический отдел (Finance & Legal)",
}


class Registration(BaseModel):
    name: str
    two_name: str
    phone_number: str = Field(..., pattern=r"^\+?\d{10,15}$")
    email: EmailStr
    password: SecretStr = Field(..., min_length=4, max_length=64)
    birth_day: date   # дата рождения в формате ГГГГ-ММ-ДД, например "1995-03-14"


# Что CEO выдаёт сотруднику при одобрении заявки или смене должности
class RoleAssignment(BaseModel):
    role: Position
    job: Department


# Отпуск: даты в формате ГГГГ-ММ-ДД, например "2026-07-01"
class AddVacation(BaseModel):
    start_date: date
    end_date: date
    user_id: int | None = None   # кому отпуск; не указан — себе. Другим может ставить только CEO


class AddPost(BaseModel):
    name: str = Field(..., min_length=5, max_length=45)
    avatar: UploadFile
    description: str

# id документа и автор назначаются сервером, клиент присылает только содержимое
class AddDocuments(BaseModel):
    name: str
    content: str


# Редактирование документа: присылаются только поля, которые меняются
class EditDocument(BaseModel):
    name: str | None = None
    content: str | None = None


class AddWikiCategory(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)


class AddWikiArticle(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    content: str
    category_id: int


# Редактирование статьи: присылаются только поля, которые меняются
class EditWikiArticle(BaseModel):
    title: str | None = Field(None, min_length=2, max_length=150)
    content: str | None = None
    category_id: int | None = None


# Регистрация сотрудника: создаёт заявку, которую одобряет CEO
@app.post("/register", status_code=status.HTTP_201_CREATED)
def register_employee(registration: Registration):
    email = registration.email.lower()

    if not date(1900, 1, 1) <= registration.birth_day <= date.today():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неверная дата рождения"
        )

    for person in users + [a for a in applications if a["status"] == "pending"]:
        if email == person["email"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Пользователь с такой почтой уже зарегистрирован"
            )
        if registration.phone_number == person["phone_number"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Этот номер телефона уже используется"
            )

    data = {
        "name": registration.name,
        "two_name": registration.two_name,
        "birth_day": registration.birth_day,
        "phone_number": registration.phone_number,
        "email": email,
        "password": hash_password(registration.password.get_secret_value())
    }

    if not users:
        new_user = {
            "id": 1,
            **data,
            "role": Position.CEO.value,
            "job": Department.EXECUTIVE.value
        }
        users.append(new_user)
        return {"message": "Вы зарегистрированы как CEO", "id": new_user["id"]}

    application = {"id": next_id("applications", applications), **data, "status": "pending"}
    applications.append(application)
    return {
        "message": "Заявка отправлена CEO на рассмотрение",
        "application_id": application["id"]
    }


# Заявки в профиле CEO
@app.get("/ceo/applications")
def get_applications(ceo: dict = Depends(check_ceo)):
    return [
        {
            "id": a["id"],
            "name": a["name"],
            "two_name": a["two_name"],
            "birth_day": a["birth_day"],
            "phone_number": a["phone_number"],
            "email": a["email"]
        }
        for a in applications if a["status"] == "pending"
    ]


# CEO одобряет заявку и выдаёт должность и отдел
@app.post("/ceo/applications/{application_id}/approve", status_code=status.HTTP_201_CREATED)
def approve_application(
    application_id: int,
    assignment: RoleAssignment,
    ceo: dict = Depends(check_ceo)
):
    application = find_application(application_id)
    application["status"] = "approved"

    new_user = {
        "id": next_id("users", users),
        "name": application["name"],
        "two_name": application["two_name"],
        "birth_day": application["birth_day"],
        "role": assignment.role.value,
        "job": assignment.job.value,
        "phone_number": application["phone_number"],
        "email": application["email"],
        "password": application["password"]
    }
    users.append(new_user)

    return {
        "message": "Сотрудник зарегистрирован",
        "id": new_user["id"],
        "name": new_user["name"],
        "two_name": new_user["two_name"],
        "birth_day": new_user["birth_day"],
        "position_code": assignment.role.value,
        "position_name": POSITION_LABELS[assignment.role],
        "department_code": assignment.job.value,
        "department_name": DEPARTMENT_LABELS[assignment.job]
    }


# CEO отклоняет заявку
@app.post("/ceo/applications/{application_id}/reject")
def reject_application(application_id: int, ceo: dict = Depends(check_ceo)):
    application = find_application(application_id)
    application["status"] = "rejected"
    return {"message": "Заявка отклонена"}


# CEO меняет должность и отдел уже работающему сотруднику
@app.patch("/ceo/users/{user_id}/role")
def change_role(user_id: int, assignment: RoleAssignment, ceo: dict = Depends(check_ceo)):
    user = find_user(user_id)
    if user["id"] == ceo["id"] and assignment.role != Position.CEO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CEO не может снять должность CEO с самого себя"
        )
    user["role"] = assignment.role.value
    user["job"] = assignment.job.value
    return {
        "message": "Должность изменена",
        "position_name": POSITION_LABELS[assignment.role],
        "department_name": DEPARTMENT_LABELS[assignment.job]
    }


# Вход по почте и паролю, возвращает токен
@app.post("/login")
def login(form: OAuth2PasswordRequestForm = Depends()):
    email = form.username.lower()
    for user in users:
        if user["email"] == email and verify_password(form.password, user["password"]):
            token = secrets.token_hex(32)
            tokens[token] = user["id"]
            return {"access_token": token, "token_type": "bearer"}

    for application in applications:
        if (application["email"] == email and application["status"] == "pending"
                and verify_password(form.password, application["password"])):
            raise HTTPException(status_code=403, detail="Заявка ещё не одобрена CEO")

    raise HTTPException(status_code=401, detail="Неверная почта или пароль")


# Выход: токен перестаёт действовать
@app.post("/logout")
def logout(token: str = Depends(oauth2_scheme)):
    tokens.pop(token, None)
    return {"message": "Вы вышли из системы"}


# Свой профиль
@app.get("/me")
def get_me(user: dict = Depends(get_current_user)):
    return {key: value for key, value in user.items() if key != "password"}


# Получение всех должностей
@app.get("/positions/get_positions")
def get_positions():
    return [
        {"value": pos.value, "label": POSITION_LABELS[pos]}
        for pos in Position
    ]


# Получение всех подразделений (для фильтров на клиенте)
@app.get("/departments")
def get_departments():
    return [
        {"value": dep.value, "label": DEPARTMENT_LABELS[dep]}
        for dep in Department
    ]

# Отпуск для ответа клиенту: с именем, фамилией и подразделением сотрудника из профиля
def vacation_with_user(vacation: dict) -> dict:
    user = get_user_or_none(vacation["user_id"])
    return {
        **vacation,
        "days": (vacation["end_date"] - vacation["start_date"]).days + 1,
        "name": user["name"] if user else None,
        "two_name": user["two_name"] if user else None,
        "job": user["job"] if user else None,
        "job_name": DEPARTMENT_LABELS[Department(user["job"])] if user else None
    }

@app.get("/vacations")
def get_vacations(
    user_id: int | None = None,
    job: Department | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    current_user: dict = Depends(get_current_user)
):
    result = [vacation_with_user(v) for v in vacations]

    if user_id:
        result = [v for v in result if v["user_id"] == user_id]
    if job:
        result = [v for v in result if v["job"] == job.value]
    if date_from:
        result = [v for v in result if v["end_date"] >= date_from]
    if date_to:
        result = [v for v in result if v["start_date"] <= date_to]

    return sorted(result, key=lambda v: v["start_date"])


@app.post("/vacations", status_code=status.HTTP_201_CREATED)
def add_vacation(vacation: AddVacation, current_user: dict = Depends(get_current_user)):
    user_id = vacation.user_id or current_user["id"]

    if user_id != current_user["id"] and current_user["role"] != "CEO":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Ставить отпуск другим может только CEO"
        )
    find_user(user_id)

    if vacation.end_date < vacation.start_date:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Дата окончания раньше даты начала"
        )

    for v in vacations:
        if (v["user_id"] == user_id
                and v["start_date"] <= vacation.end_date
                and vacation.start_date <= v["end_date"]):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Отпуск пересекается с уже существующим"
            )

    new_vacation = {
        "id": next_id("vacations", vacations),
        "user_id": user_id,
        "start_date": vacation.start_date,
        "end_date": vacation.end_date
    }
    vacations.append(new_vacation)

    return vacation_with_user(new_vacation)


# Удалить отпуск (свой или любой, если ты CEO)
@app.delete("/vacations/{vacation_id}")
def delete_vacation(vacation_id: int, current_user: dict = Depends(get_current_user)):
    vacation = find_vacation(vacation_id)

    if vacation["user_id"] != current_user["id"] and current_user["role"] != "CEO":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Удалять чужие отпуска может только CEO"
        )

    vacations.remove(vacation)
    return {"message": "Отпуск удалён"}

@app.get("/users")
def get_users(
    search: str | None = None,
    job: Department | None = None,
    current_user: dict = Depends(get_current_user)
):
    result = users

    if search:
        text = search.lower()
        result = [
            u for u in result
            if text in u["name"].lower() or text in u["two_name"].lower()
        ]

    if job:
        result = [u for u in result if u["job"] == job.value]

    return [
        {key: value for key, value in u.items() if key != "password"}
        for u in result
    ]

def with_author(item: dict) -> dict:
    author = get_user_or_none(item["author_id"])
    return {
        **item,
        "author_name": author["name"] if author else None,
        "author_two_name": author["two_name"] if author else None
    }


@app.post("/posts/", status_code=status.HTTP_201_CREATED)
def add_post(
    post: Annotated[AddPost, Form()],
    user: dict = Depends(get_current_user)
):
    new_post = {
        "id": len(posts) + 1,
        "name": post.name,
        "description": post.description,
        "avatar": post.avatar.filename,
        "author_id": user["id"]
    }

    posts.append(new_post)

    return with_author(new_post)

@app.get("/posts/")
def get_posts():
    return [with_author(p) for p in posts]

@app.post("/add_documents", status_code=status.HTTP_201_CREATED)
def add_documents(
    document: AddDocuments,
    current_user: dict = Depends(get_current_user)
):
    new_document = {
        "id": next_id("documents", documents),
        "name": document.name,
        "content": document.content,
        "author_id": current_user["id"]
    }

    documents.append(new_document)

    return with_author(new_document)

# Каталог документов с поиском по названию и тексту и фильтром по автору
# Примеры: /documents?search=отпуск, /documents?author_id=1, /documents?search=правила&author_id=1
@app.get("/documents")
def get_documents(
    search: str | None = None,
    author_id: int | None = None,
    current_user: dict = Depends(get_current_user)
):
    result = documents

    if search:
        text = search.lower()
        result = [
            d for d in result
            if text in d["name"].lower() or text in d["content"].lower()
        ]

    if author_id:
        result = [d for d in result if d["author_id"] == author_id]

    return [with_author(d) for d in result]

@app.get("/documents/{document_id}")
def see_documents(document_id: int, current_user: dict = Depends(get_current_user)):
    document = find_document(document_id)

    return with_author(document)


# Редактировать документ (автор или CEO)
@app.patch("/documents/{document_id}")
def edit_document(
    document_id: int,
    changes: EditDocument,
    current_user: dict = Depends(get_current_user)
):
    document = find_document(document_id)
    check_owner_or_ceo(document, current_user, "документы")

    if changes.name is not None:
        document["name"] = changes.name
    if changes.content is not None:
        document["content"] = changes.content

    return with_author(document)


# Удалить документ (автор или CEO)
@app.delete("/documents/{document_id}")
def delete_document(document_id: int, current_user: dict = Depends(get_current_user)):
    document = find_document(document_id)
    check_owner_or_ceo(document, current_user, "документы")

    documents.remove(document)
    return {"message": "Документ удалён"}

@app.get("/users/{user_id}")
def get_user_card(user_id: int, current_user: dict = Depends(get_current_user)):
    user = find_user(user_id)

    return {
        "id": user["id"],
        "name": user["name"],
        "two_name": user["two_name"],
        "phone_number": user["phone_number"],
        "email": user["email"],
        "birth_day": user["birth_day"],
        "role": user["role"],
        "role_name": POSITION_LABELS[Position(user["role"])],
        "job": user["job"],
        "job_name": DEPARTMENT_LABELS[Department(user["job"])]
    }

# Просмотр одного отпуска
@app.get("/vacations/{vacation_id}")
def get_vacation(vacation_id: int, current_user: dict = Depends(get_current_user)):
    return vacation_with_user(find_vacation(vacation_id))


# ======================= База знаний (Wiki) =======================

# Статья для ответа клиенту: с названием категории, автором и последним редактором
def article_with_details(article: dict) -> dict:
    category = next((c for c in wiki_categories if c["id"] == article["category_id"]), None)
    editor = get_user_or_none(article["editor_id"])
    return {
        **with_author(article),
        "category_name": category["name"] if category else None,
        "editor_name": editor["name"] if editor else None,
        "editor_two_name": editor["two_name"] if editor else None
    }


# Все категории с количеством статей в каждой
@app.get("/wiki/categories")
def get_wiki_categories(current_user: dict = Depends(get_current_user)):
    return [
        {
            **c,
            "articles_count": sum(1 for a in wiki_articles if a["category_id"] == c["id"])
        }
        for c in wiki_categories
    ]


# Создать категорию
@app.post("/wiki/categories", status_code=status.HTTP_201_CREATED)
def add_wiki_category(category: AddWikiCategory, current_user: dict = Depends(get_current_user)):
    if any(c["name"].lower() == category.name.lower() for c in wiki_categories):
        raise HTTPException(status_code=400, detail="Такая категория уже есть")

    new_category = {"id": next_id("wiki_categories", wiki_categories), "name": category.name}
    wiki_categories.append(new_category)
    return new_category


@app.get("/wiki/articles")
def get_wiki_articles(
    category_id: int | None = None,
    search: str | None = None,
    current_user: dict = Depends(get_current_user)
):
    result = wiki_articles

    if category_id:
        result = [a for a in result if a["category_id"] == category_id]

    if search:
        text = search.lower()
        result = [
            a for a in result
            if text in a["title"].lower() or text in a["content"].lower()
        ]

    return [article_with_details(a) for a in result]


# Просмотр одной статьи
@app.get("/wiki/articles/{article_id}")
def get_wiki_article(article_id: int, current_user: dict = Depends(get_current_user)):
    return article_with_details(find_wiki_article(article_id))


# Создать статью
@app.post("/wiki/articles", status_code=status.HTTP_201_CREATED)
def add_wiki_article(article: AddWikiArticle, current_user: dict = Depends(get_current_user)):
    find_wiki_category(article.category_id)

    now = datetime.now()
    new_article = {
        "id": next_id("wiki_articles", wiki_articles),
        "title": article.title,
        "content": article.content,
        "category_id": article.category_id,
        "author_id": current_user["id"],
        "editor_id": current_user["id"],
        "version": 1,
        "created_at": now,
        "updated_at": now
    }
    wiki_articles.append(new_article)
    return article_with_details(new_article)


# Редактировать статью (любой вошедший). Прошлая версия сохраняется в историю
@app.patch("/wiki/articles/{article_id}")
def edit_wiki_article(
    article_id: int,
    changes: EditWikiArticle,
    current_user: dict = Depends(get_current_user)
):
    article = find_wiki_article(article_id)

    if changes.category_id is not None:
        find_wiki_category(changes.category_id)

    # сохраняем текущую версию, пока не изменили
    wiki_history.append({
        "id": next_id("wiki_history", wiki_history),
        "article_id": article["id"],
        "version": article["version"],
        "title": article["title"],
        "content": article["content"],
        "category_id": article["category_id"],
        "editor_id": article["editor_id"],
        "edited_at": article["updated_at"]
    })

    if changes.title is not None:
        article["title"] = changes.title
    if changes.content is not None:
        article["content"] = changes.content
    if changes.category_id is not None:
        article["category_id"] = changes.category_id

    article["version"] += 1
    article["editor_id"] = current_user["id"]
    article["updated_at"] = datetime.now()

    return article_with_details(article)


# История изменений статьи: все прошлые версии, от новых к старым
@app.get("/wiki/articles/{article_id}/history")
def get_wiki_article_history(article_id: int, current_user: dict = Depends(get_current_user)):
    find_wiki_article(article_id)

    result = []
    for h in wiki_history:
        if h["article_id"] == article_id:
            editor = get_user_or_none(h["editor_id"])
            result.append({
                **h,
                "editor_name": editor["name"] if editor else None,
                "editor_two_name": editor["two_name"] if editor else None
            })

    return sorted(result, key=lambda h: h["version"], reverse=True)


# Удалить статью вместе с историей (автор или CEO)
@app.delete("/wiki/articles/{article_id}")
def delete_wiki_article(article_id: int, current_user: dict = Depends(get_current_user)):
    article = find_wiki_article(article_id)
    check_owner_or_ceo(article, current_user, "статьи")

    wiki_articles.remove(article)
    wiki_history[:] = [h for h in wiki_history if h["article_id"] != article_id]
    return {"message": "Статья удалена"}

def next_birthday(birth_day: date, today: date) -> date:
    def in_year(year: int) -> date:
        try:
            return birth_day.replace(year=year)
        except ValueError:
            return date(year, 2, 28)

    birthday = in_year(today.year)
    if birthday < today:
        birthday = in_year(today.year + 1)
    return birthday


# Ближайшие дни рождения сотрудников, от ближайшего к дальнему
# Примеры: /birthdays (на 30 дней вперёд), /birthdays?days=7, /birthdays?days=0 (только сегодня)
@app.get("/birthdays")
def get_birthdays(days: int = 30, current_user: dict = Depends(get_current_user)):
    if not 0 <= days <= 366:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="days должен быть от 0 до 366"
        )

    today = date.today()
    result = []
    for user in users:
        birthday = next_birthday(user["birth_day"], today)
        days_left = (birthday - today).days
        if days_left <= days:
            result.append({
                "id": user["id"],
                "name": user["name"],
                "two_name": user["two_name"],
                "job_name": DEPARTMENT_LABELS[Department(user["job"])],
                "birth_day": user["birth_day"],
                "next_birthday": birthday,
                "days_left": days_left,          # 0 — сегодня
                "turns": birthday.year - user["birth_day"].year   # сколько исполнится
            })

    return sorted(result, key=lambda b: b["days_left"])


# ======================= Единый поиск =======================

# Кусок текста вокруг найденного слова, чтобы показать его в результатах поиска
def snippet(text: str, query: str, width: int = 40) -> str:
    pos = text.lower().find(query)
    if pos == -1:
        return text[:width * 2] + ("…" if len(text) > width * 2 else "")
    start = max(pos - width, 0)
    end = min(pos + len(query) + width, len(text))
    return ("…" if start > 0 else "") + text[start:end] + ("…" if end < len(text) else "")


# Поиск сразу по сотрудникам, документам и статьям Wiki
# Пример: /search?q=отпуск
@app.get("/search")
def search_all(q: str, current_user: dict = Depends(get_current_user)):
    text = q.strip().lower()
    if len(text) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Введите хотя бы 2 символа"
        )

    found_users = []
    for u in users:
        job_name = DEPARTMENT_LABELS[Department(u["job"])]
        role_name = POSITION_LABELS[Position(u["role"])]
        if any(text in field.lower() for field in
               (u["name"], u["two_name"], u["email"], job_name, role_name)):
            found_users.append({
                "id": u["id"],
                "name": u["name"],
                "two_name": u["two_name"],
                "role_name": role_name,
                "job_name": job_name
            })

    found_documents = []
    for d in documents:
        if text in d["name"].lower() or text in d["content"].lower():
            author = get_user_or_none(d["author_id"])
            found_documents.append({
                "id": d["id"],
                "name": d["name"],
                "snippet": snippet(d["content"], text),
                "author_name": f'{author["name"]} {author["two_name"]}' if author else None
            })

    found_articles = []
    for a in wiki_articles:
        if text in a["title"].lower() or text in a["content"].lower():
            category = next((c for c in wiki_categories if c["id"] == a["category_id"]), None)
            found_articles.append({
                "id": a["id"],
                "title": a["title"],
                "snippet": snippet(a["content"], text),
                "category_name": category["name"] if category else None
            })

    return {
        "query": q,
        "total": len(found_users) + len(found_documents) + len(found_articles),
        "users": found_users,
        "documents": found_documents,
        "articles": found_articles
    }


# ======================= Тестовые данные =======================
# Сами данные лежат в test_data.py, здесь они только загружаются в списки
# Вход за CEO: ceo@ecology.ru / 1234

from test_data import (
    TEST_PASSWORD, TEST_USERS, TEST_APPLICATIONS, TEST_VACATIONS,
    TEST_DOCUMENTS, TEST_WIKI_CATEGORIES, TEST_WIKI_ARTICLES
)


def seed_test_data():
    for i, user in enumerate(TEST_USERS, start=1):
        users.append({"id": i, **user, "password": hash_password(TEST_PASSWORD)})

    for i, application in enumerate(TEST_APPLICATIONS, start=1):
        applications.append({
            "id": i,
            **application,
            "password": hash_password(TEST_PASSWORD),
            "status": "pending"
        })

    for i, vacation in enumerate(TEST_VACATIONS, start=1):
        vacations.append({"id": i, **vacation})

    for i, document in enumerate(TEST_DOCUMENTS, start=1):
        documents.append({"id": i, **document})

    for i, name in enumerate(TEST_WIKI_CATEGORIES, start=1):
        wiki_categories.append({"id": i, "name": name})

    now = datetime.now()
    for i, article in enumerate(TEST_WIKI_ARTICLES, start=1):
        wiki_articles.append({
            "id": i,
            **article,
            "editor_id": article["author_id"],
            "version": 1,
            "created_at": now,
            "updated_at": now
        })

    # Запоминаем занятые id, чтобы новые записи их не повторили даже после удаления
    for name, items in [("users", users), ("applications", applications),
                        ("documents", documents), ("vacations", vacations),
                        ("wiki_categories", wiki_categories), ("wiki_articles", wiki_articles)]:
        last_ids[name] = max((item["id"] for item in items), default=0)


seed_test_data()
