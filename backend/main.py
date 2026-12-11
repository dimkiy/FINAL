from fastapi import FastAPI, HTTPException, status, UploadFile, Depends, Form, Response
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from typing import Annotated
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from enum import Enum
from datetime import date, datetime, timedelta
import base64
import hashlib
import secrets
from pydantic import BaseModel, EmailStr, SecretStr, Field
import storage
from test_data import (
    TEST_PASSWORD, TEST_USERS, TEST_APPLICATIONS, TEST_VACATIONS,
    TEST_DOCUMENTS, TEST_WIKI_CATEGORIES, TEST_WIKI_ARTICLES, TEST_POSTS
)

app = FastAPI(
    title="Корпоративный портал АО «Экология»",
    description="Backend портала: сотрудники, отпуска, документы, база знаний и поиск",
    version="1.0",
    openapi_tags=[
        {"name": "Вход и профиль", "description": "Регистрация, вход по почте и паролю, свой профиль"},
        {"name": "Панель CEO", "description": "Заявки на регистрацию и смена должностей. Только для CEO"},
        {"name": "Сотрудники", "description": "Справочник сотрудников, карточки и дни рождения"},
        {"name": "Отпуска", "description": "График отпусков с фильтрами"},
        {"name": "Документы", "description": "Каталог документов: просмотр, поиск, редактирование"},
        {"name": "База знаний (Wiki)", "description": "Категории, статьи и история изменений"},
        {"name": "Поиск", "description": "Единый поиск по сотрудникам, документам и статьям"},
        {"name": "Посты", "description": "Посты сотрудников"},
        {"name": "Справочники", "description": "Списки должностей и подразделений для форм и фильтров"},
    ]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)


# Сжатие ответов: JSON, скрипты и стили уходят в 3–5 раз меньше по объёму.
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.middleware("http")
async def save_changes(request, call_next):
    """После каждого успешного изменения данных сохраняем их в SQLite."""
    response = await call_next(request)
    if request.method in {"POST", "PATCH", "PUT", "DELETE"} and response.status_code < 400:
        storage.save(collections(), tokens)
    return response

users = []
posts = []
applications = []
documents = []
vacations = []
wiki_categories = []
wiki_articles = []
wiki_history = []
tokens = {}


def collections() -> dict[str, list]:
    return {
        "users": users, "applications": applications, "vacations": vacations,
        "documents": documents, "posts": posts, "wiki_categories": wiki_categories,
        "wiki_articles": wiki_articles, "wiki_history": wiki_history
    }

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="login")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${digest}"


def verify_password(password: str, stored: str) -> bool:
    salt, digest = stored.split("$")
    check = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 100_000).hex()
    return secrets.compare_digest(check, digest)


def get_current_user(token: str = Depends(oauth2_scheme)):
    user = get_user_or_none(tokens.get(token))
    if user is not None:
        return user
    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Нужно войти в систему",
        headers={"WWW-Authenticate": "Bearer"}
    )


def check_ceo(user: dict = Depends(get_current_user)):
    if user["role"] != "CEO":
        raise HTTPException(status_code=403, detail="Доступно только для CEO")
    return user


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

last_ids = {}


def next_id(name: str, items: list) -> int:
    last = max([last_ids.get(name, 0)] + [item["id"] for item in items])
    last_ids[name] = last + 1
    return last + 1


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
    birth_day: date


class RoleAssignment(BaseModel):
    role: Position
    job: Department


class AddVacation(BaseModel):
    start_date: date
    end_date: date
    user_id: int | None = None


class AddPost(BaseModel):
    name: str = Field(..., min_length=5, max_length=45)
    description: str = Field(..., min_length=1, max_length=2000)
    avatar: UploadFile | None = None


class AttachedFile(BaseModel):
    name: str
    type: str = ""
    size: int = Field(..., ge=0, le=2 * 1024 * 1024)
    data: str


class AddDocuments(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    content: str
    category: str = Field("Общее", min_length=1, max_length=60)
    file: AttachedFile | None = None


class EditDocument(BaseModel):
    name: str | None = Field(None, min_length=1, max_length=150)
    content: str | None = None
    category: str | None = Field(None, min_length=1, max_length=60)
    file: AttachedFile | None = None


class AddWikiCategory(BaseModel):
    name: str = Field(..., min_length=2, max_length=60)


class AddWikiArticle(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    content: str
    category_id: int


class EditWikiArticle(BaseModel):
    title: str | None = Field(None, min_length=2, max_length=150)
    content: str | None = None
    category_id: int | None = None


@app.post("/register", status_code=status.HTTP_201_CREATED, tags=["Вход и профиль"])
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


@app.get("/ceo/applications", tags=["Панель CEO"])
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


@app.post("/ceo/applications/{application_id}/approve", status_code=status.HTTP_201_CREATED, tags=["Панель CEO"])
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


@app.post("/ceo/applications/{application_id}/reject", tags=["Панель CEO"])
def reject_application(application_id: int, ceo: dict = Depends(check_ceo)):
    application = find_application(application_id)
    application["status"] = "rejected"
    return {"message": "Заявка отклонена"}


@app.patch("/ceo/users/{user_id}/role", tags=["Панель CEO"])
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


@app.post("/login", tags=["Вход и профиль"])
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


@app.post("/logout", tags=["Вход и профиль"])
def logout(token: str = Depends(oauth2_scheme)):
    tokens.pop(token, None)
    return {"message": "Вы вышли из системы"}


@app.get("/me", tags=["Вход и профиль"])
def get_me(user: dict = Depends(get_current_user)):
    return {key: value for key, value in user.items() if key != "password"}


@app.get("/positions", tags=["Справочники"])
def get_positions():
    return [
        {"value": pos.value, "label": POSITION_LABELS[pos]}
        for pos in Position
    ]


@app.get("/departments", tags=["Справочники"])
def get_departments():
    return [
        {"value": dep.value, "label": DEPARTMENT_LABELS[dep]}
        for dep in Department
    ]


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


@app.get("/vacations", tags=["Отпуска"])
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


@app.post("/vacations", status_code=status.HTTP_201_CREATED, tags=["Отпуска"])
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
        if (v["user_id"] == user_id and v["status"] != "rejected"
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
        "end_date": vacation.end_date,
        "status": "approved" if current_user["role"] == "CEO" else "pending"
    }
    vacations.append(new_vacation)

    return vacation_with_user(new_vacation)


@app.get("/vacations/{vacation_id}", tags=["Отпуска"])
def get_vacation(vacation_id: int, current_user: dict = Depends(get_current_user)):
    return vacation_with_user(find_vacation(vacation_id))


@app.post("/vacations/{vacation_id}/approve", tags=["Отпуска"])
def approve_vacation(vacation_id: int, ceo: dict = Depends(check_ceo)):
    vacation = find_vacation(vacation_id)
    vacation["status"] = "approved"
    return vacation_with_user(vacation)


@app.post("/vacations/{vacation_id}/reject", tags=["Отпуска"])
def reject_vacation(vacation_id: int, ceo: dict = Depends(check_ceo)):
    vacation = find_vacation(vacation_id)
    vacation["status"] = "rejected"
    return vacation_with_user(vacation)


@app.delete("/vacations/{vacation_id}", tags=["Отпуска"])
def delete_vacation(vacation_id: int, current_user: dict = Depends(get_current_user)):
    vacation = find_vacation(vacation_id)

    if vacation["user_id"] != current_user["id"] and current_user["role"] != "CEO":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Удалять чужие отпуска может только CEO"
        )

    vacations.remove(vacation)
    return {"message": "Отпуск удалён"}


@app.get("/users", tags=["Сотрудники"])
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


@app.get("/users/{user_id}", tags=["Сотрудники"])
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


def media_url(kind: str, item_id: int, data: str) -> str:
    # Версия в адресе меняется вместе с содержимым — поэтому браузер может кэшировать файл навсегда.
    return f"/media/{kind}/{item_id}?v={hashlib.md5(data.encode()).hexdigest()[:10]}"


def decode_data_url(data: str) -> tuple[str, bytes]:
    head, _, body = data.partition(",")
    mime = head.removeprefix("data:").split(";")[0] or "application/octet-stream"
    return mime, base64.b64decode(body)


def public_post(post: dict) -> dict:
    """Картинка поста отдаётся отдельным кэшируемым файлом, а не base64 внутри JSON."""
    result = with_author(post)
    if (post.get("image") or "").startswith("data:"):
        result["image"] = media_url("posts", post["id"], post["image"])
    return result


def public_document(document: dict) -> dict:
    result = with_author(document)
    file = document.get("file")
    if file and str(file.get("data", "")).startswith("data:"):
        result["file"] = {**file, "data": media_url("documents", document["id"], file["data"])}
    return result


MEDIA_CACHE = {"Cache-Control": "public, max-age=31536000, immutable"}


@app.get("/media/posts/{post_id}", tags=["Посты"])
def post_image(post_id: int):
    post = find_post(post_id)
    if not (post.get("image") or "").startswith("data:"):
        raise HTTPException(status_code=404, detail="У поста нет загруженной картинки")
    mime, content = decode_data_url(post["image"])
    return Response(content, media_type=mime, headers=MEDIA_CACHE)


@app.get("/media/documents/{document_id}", tags=["Документы"])
def document_file(document_id: int, token: str):
    # Ссылку открывает браузер (картинка или скачивание), заголовок авторизации он не передаст,
    # поэтому токен приходит параметром.
    if get_user_or_none(tokens.get(token)) is None:
        raise HTTPException(status_code=401, detail="Нужно войти в систему")
    document = find_document(document_id)
    file = document.get("file")
    if not file or not str(file.get("data", "")).startswith("data:"):
        raise HTTPException(status_code=404, detail="У документа нет файла")
    mime, content = decode_data_url(file["data"])
    return Response(content, media_type=file.get("type") or mime, headers={"Cache-Control": "private, max-age=31536000, immutable"})


def with_author(item: dict) -> dict:
    author = get_user_or_none(item["author_id"])
    return {
        **item,
        "author_name": author["name"] if author else None,
        "author_two_name": author["two_name"] if author else None
    }


def read_image(avatar: UploadFile | None) -> str | None:
    if avatar is None or not avatar.filename:
        return None
    if not (avatar.content_type or "").startswith("image/"):
        raise HTTPException(status_code=400, detail="Можно прикрепить только картинку")
    data = avatar.file.read()
    if len(data) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Картинка должна быть не больше 2 МБ")
    return f"data:{avatar.content_type};base64,{base64.b64encode(data).decode()}"


def find_post(post_id: int):
    for post in posts:
        if post["id"] == post_id:
            return post
    raise HTTPException(status_code=404, detail="Пост не найден")


@app.post("/posts", status_code=status.HTTP_201_CREATED, tags=["Посты"])
def add_post(
    post: Annotated[AddPost, Form()],
    user: dict = Depends(get_current_user)
):
    image = read_image(post.avatar)

    new_post = {
        "id": next_id("posts", posts),
        "name": post.name,
        "description": post.description,
        "image": image,
        "author_id": user["id"],
        "created_at": datetime.now()
    }

    posts.append(new_post)

    return public_post(new_post)


@app.get("/posts", tags=["Посты"])
def get_posts():
    return [public_post(p) for p in sorted(posts, key=lambda p: p["created_at"], reverse=True)]


@app.patch("/posts/{post_id}", tags=["Посты"])
def edit_post(
    post_id: int,
    changes: Annotated[AddPost, Form()],
    user: dict = Depends(get_current_user)
):
    post = find_post(post_id)
    check_owner_or_ceo(post, user, "посты")
    post["name"] = changes.name
    post["description"] = changes.description
    post["image"] = read_image(changes.avatar) or post["image"]
    return public_post(post)


@app.delete("/posts/{post_id}", tags=["Посты"])
def delete_post(post_id: int, user: dict = Depends(get_current_user)):
    post = find_post(post_id)
    check_owner_or_ceo(post, user, "посты")
    posts.remove(post)
    return {"message": "Пост удалён"}


@app.post("/documents", status_code=status.HTTP_201_CREATED, tags=["Документы"])
def add_documents(
    document: AddDocuments,
    current_user: dict = Depends(get_current_user)
):
    new_document = {
        "id": next_id("documents", documents),
        "name": document.name,
        "content": document.content,
        "category": document.category,
        "file": document.file.model_dump() if document.file else None,
        "author_id": current_user["id"]
    }

    documents.append(new_document)

    return public_document(new_document)


@app.get("/documents", tags=["Документы"])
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

    return [public_document(d) for d in result]


@app.get("/documents/{document_id}", tags=["Документы"])
def see_documents(document_id: int, current_user: dict = Depends(get_current_user)):
    document = find_document(document_id)

    return public_document(document)


@app.patch("/documents/{document_id}", tags=["Документы"])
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
    if changes.category is not None:
        document["category"] = changes.category
    if changes.file is not None:
        document["file"] = changes.file.model_dump()

    return public_document(document)


@app.delete("/documents/{document_id}", tags=["Документы"])
def delete_document(document_id: int, current_user: dict = Depends(get_current_user)):
    document = find_document(document_id)
    check_owner_or_ceo(document, current_user, "документы")

    documents.remove(document)
    return {"message": "Документ удалён"}


def article_with_details(article: dict) -> dict:
    category = next((c for c in wiki_categories if c["id"] == article["category_id"]), None)
    editor = get_user_or_none(article["editor_id"])
    return {
        **with_author(article),
        "category_name": category["name"] if category else None,
        "editor_name": editor["name"] if editor else None,
        "editor_two_name": editor["two_name"] if editor else None
    }


@app.get("/wiki/categories", tags=["База знаний (Wiki)"])
def get_wiki_categories(current_user: dict = Depends(get_current_user)):
    return [
        {
            **c,
            "articles_count": sum(1 for a in wiki_articles if a["category_id"] == c["id"])
        }
        for c in wiki_categories
    ]


@app.post("/wiki/categories", status_code=status.HTTP_201_CREATED, tags=["База знаний (Wiki)"])
def add_wiki_category(category: AddWikiCategory, current_user: dict = Depends(get_current_user)):
    if any(c["name"].lower() == category.name.lower() for c in wiki_categories):
        raise HTTPException(status_code=400, detail="Такая категория уже есть")

    new_category = {"id": next_id("wiki_categories", wiki_categories), "name": category.name}
    wiki_categories.append(new_category)
    return new_category


@app.get("/wiki/articles", tags=["База знаний (Wiki)"])
def get_wiki_articles(
    category_id: int | None = None,
    search: str | None = None,
    with_history: bool = False,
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

    if with_history:
        # История всех статей одним запросом, вместо отдельного запроса на каждую статью.
        return [{**article_with_details(a), "history": article_history(a["id"])} for a in result]
    return [article_with_details(a) for a in result]


@app.get("/wiki/articles/{article_id}", tags=["База знаний (Wiki)"])
def get_wiki_article(article_id: int, current_user: dict = Depends(get_current_user)):
    return article_with_details(find_wiki_article(article_id))


@app.post("/wiki/articles", status_code=status.HTTP_201_CREATED, tags=["База знаний (Wiki)"])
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


@app.patch("/wiki/articles/{article_id}", tags=["База знаний (Wiki)"])
def edit_wiki_article(
    article_id: int,
    changes: EditWikiArticle,
    current_user: dict = Depends(get_current_user)
):
    article = find_wiki_article(article_id)

    if changes.category_id is not None:
        find_wiki_category(changes.category_id)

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


@app.get("/wiki/articles/{article_id}/history", tags=["База знаний (Wiki)"])
def get_wiki_article_history(article_id: int, current_user: dict = Depends(get_current_user)):
    find_wiki_article(article_id)
    return article_history(article_id)


def article_history(article_id: int) -> list[dict]:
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


@app.delete("/wiki/articles/{article_id}", tags=["База знаний (Wiki)"])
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


@app.get("/birthdays", tags=["Сотрудники"])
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
                "days_left": days_left,
                "turns": birthday.year - user["birth_day"].year
            })

    return sorted(result, key=lambda b: b["days_left"])


def snippet(text: str, query: str, width: int = 40) -> str:
    pos = text.lower().find(query)
    if pos == -1:
        return text[:width * 2] + ("…" if len(text) > width * 2 else "")
    start = max(pos - width, 0)
    end = min(pos + len(query) + width, len(text))
    return ("…" if start > 0 else "") + text[start:end] + ("…" if end < len(text) else "")


@app.get("/search", tags=["Поиск"])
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
        vacations.append({"id": i, "status": "approved", **vacation})

    for i, document in enumerate(TEST_DOCUMENTS, start=1):
        documents.append({"id": i, "category": "Общее", "file": None, **document})

    for i, name in enumerate(TEST_WIKI_CATEGORIES, start=1):
        wiki_categories.append({"id": i, "name": name})

    now = datetime.now()
    for i, post in enumerate(TEST_POSTS, start=1):
        posts.append({
            "id": i,
            "name": post["name"],
            "description": post["description"],
            "image": post.get("image"),
            "author_id": post["author_id"],
            "created_at": now - timedelta(hours=post["hours_ago"])
        })

    for i, article in enumerate(TEST_WIKI_ARTICLES, start=1):
        wiki_articles.append({
            "id": i,
            **article,
            "editor_id": article["author_id"],
            "version": 1,
            "created_at": now,
            "updated_at": now
        })


def remember_last_ids():
    for name, items in collections().items():
        last_ids[name] = max((item["id"] for item in items), default=0)


# Номер версии тестовых данных. Если его поднять, при запуске в уже существующую
# базу добавятся новые тестовые посты и отпуска, а данные пользователей останутся.
SEED_VERSION = 3


def top_up_test_data():
    now = datetime.now()
    names = {p["name"] for p in posts}
    for post in TEST_POSTS:
        if post["name"] in names:
            for old in posts:
                if old["name"] == post["name"]:
                    old["image"] = old["image"] or post.get("image")
                    if len(old["description"]) < len(post["description"]):
                        old["description"] = post["description"]
            continue
        posts.append({
            "id": next_id("posts", posts),
            "name": post["name"],
            "description": post["description"],
            "image": post.get("image"),
            "author_id": post["author_id"] if get_user_or_none(post["author_id"]) else 1,
            "created_at": now - timedelta(hours=post["hours_ago"])
        })

    for vacation in TEST_VACATIONS:
        if get_user_or_none(vacation["user_id"]) is None:
            continue
        busy = any(
            v["user_id"] == vacation["user_id"]
            and v["start_date"] <= vacation["end_date"] and vacation["start_date"] <= v["end_date"]
            for v in vacations
        )
        if not busy:
            vacations.append({"id": next_id("vacations", vacations), "status": "approved", **vacation})


if storage.is_empty():
    seed_test_data()
    remember_last_ids()
else:
    storage.load(collections(), tokens)
    remember_last_ids()
    if storage.seed_version() < SEED_VERSION:
        top_up_test_data()
storage.save(collections(), tokens)
storage.set_seed_version(SEED_VERSION)

# Фронтенд раздаётся тем же сервером: http://127.0.0.1:8000/
FRONTEND = Path(__file__).resolve().parent.parent / "frontend2"
if FRONTEND.is_dir():
    app.mount("/", StaticFiles(directory=FRONTEND, html=True), name="frontend")
