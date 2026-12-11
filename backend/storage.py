"""Хранение данных портала в SQLite.

SQLite встроен в Python, поэтому отдельный сервер БД не нужен: всё лежит
в одном файле portal.db рядом с этим модулем. Файл создаётся сам при первом
запуске и заполняется тестовыми данными.
"""
import json
import os
import sqlite3
from datetime import date, datetime
from pathlib import Path

DB_PATH = Path(os.environ.get("PORTAL_DB") or Path(__file__).with_name("portal.db"))

TABLES = {
    "users": """
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, two_name TEXT NOT NULL,
        birth_day DATE NOT NULL, phone_number TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL, password TEXT NOT NULL,
        role TEXT NOT NULL, job TEXT NOT NULL""",
    "applications": """
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, two_name TEXT NOT NULL,
        birth_day DATE NOT NULL, phone_number TEXT NOT NULL, email TEXT NOT NULL,
        password TEXT NOT NULL, status TEXT NOT NULL""",
    "vacations": """
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
        start_date DATE NOT NULL, end_date DATE NOT NULL, status TEXT NOT NULL""",
    "documents": """
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, content TEXT NOT NULL,
        category TEXT NOT NULL, file JSON, author_id INTEGER REFERENCES users(id)""",
    "posts": """
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL,
        image TEXT, author_id INTEGER REFERENCES users(id), created_at TIMESTAMP NOT NULL""",
    "wiki_categories": """
        id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL""",
    "wiki_articles": """
        id INTEGER PRIMARY KEY, title TEXT NOT NULL, content TEXT NOT NULL,
        category_id INTEGER REFERENCES wiki_categories(id),
        author_id INTEGER REFERENCES users(id), editor_id INTEGER REFERENCES users(id),
        version INTEGER NOT NULL, created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL""",
    "wiki_history": """
        id INTEGER PRIMARY KEY, article_id INTEGER NOT NULL, version INTEGER NOT NULL,
        title TEXT NOT NULL, content TEXT NOT NULL, category_id INTEGER,
        editor_id INTEGER, edited_at TIMESTAMP NOT NULL""",
    "tokens": """
        token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id)""",
}

DATE_COLUMNS = {"birth_day", "start_date", "end_date"}
DATETIME_COLUMNS = {"created_at", "updated_at", "edited_at"}
JSON_COLUMNS = {"file"}


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def columns(table: str) -> list[str]:
    result = []
    for line in TABLES[table].replace("\n", " ").split(","):
        name = line.split()[0]
        if name.isidentifier() and name.islower():
            result.append(name)
    return result


def create_tables(connection: sqlite3.Connection):
    for table, schema in TABLES.items():
        connection.execute(f"CREATE TABLE IF NOT EXISTS {table} ({schema})")


def to_python(column: str, value):
    if value is None:
        return None
    if column in DATE_COLUMNS:
        return date.fromisoformat(value)
    if column in DATETIME_COLUMNS:
        return datetime.fromisoformat(value)
    if column in JSON_COLUMNS:
        return json.loads(value)
    return value


def to_sql(column: str, value):
    if value is None:
        return None
    if column in JSON_COLUMNS:
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, (date, datetime)):
        return value.isoformat()
    return value


def is_empty() -> bool:
    with connect() as connection:
        create_tables(connection)
        return connection.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0


def load(collections: dict[str, list], tokens: dict[str, int]):
    """Читает все таблицы в списки, с которыми работает main.py."""
    with connect() as connection:
        for table, items in collections.items():
            items.clear()
            rows = connection.execute(f"SELECT * FROM {table} ORDER BY id").fetchall()
            for row in rows:
                items.append({key: to_python(key, row[key]) for key in row.keys()})
        tokens.clear()
        for row in connection.execute("SELECT token, user_id FROM tokens"):
            tokens[row["token"]] = row["user_id"]


def save(collections: dict[str, list], tokens: dict[str, int]):
    """Записывает текущее состояние в базу одной транзакцией."""
    connection = connect()
    try:
        with connection:
            for table, items in collections.items():
                names = columns(table)
                connection.execute(f"DELETE FROM {table}")
                connection.executemany(
                    f"INSERT INTO {table} ({', '.join(names)}) VALUES ({', '.join('?' * len(names))})",
                    [[to_sql(name, item.get(name)) for name in names] for item in items]
                )
            connection.execute("DELETE FROM tokens")
            connection.executemany("INSERT INTO tokens VALUES (?, ?)", tokens.items())
    finally:
        connection.close()


def seed_version() -> int:
    with connect() as connection:
        return connection.execute("PRAGMA user_version").fetchone()[0]


def set_seed_version(version: int):
    with connect() as connection:
        connection.execute(f"PRAGMA user_version = {int(version)}")
