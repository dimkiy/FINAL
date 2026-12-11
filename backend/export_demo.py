"""Выгружает тестовые данные для демо-версии сайта (GitHub Pages).

На GitHub Pages нет Python, поэтому там запросы обрабатывает demo.js прямо в браузере,
а стартовые данные берёт из frontend2/demo-data.json. Этот скрипт собирает файл из тех же
тестовых данных, что и настоящий backend. Запуск из корня проекта:

    python backend/export_demo.py
"""
import json
import os
import sys
import tempfile
from datetime import date, datetime
from pathlib import Path

# Чистая временная база, чтобы не трогать portal.db и получить ровно тестовые данные.
tmp = Path(tempfile.mkdtemp()) / "demo.db"
os.environ["PORTAL_DB"] = str(tmp)
sys.path.insert(0, str(Path(__file__).parent))

import main  # noqa: E402  (импорт после настройки PORTAL_DB)
from test_data import TEST_PASSWORD  # noqa: E402

now = datetime.now()


def plain(value):
    if isinstance(value, datetime):
        return value.isoformat(timespec="seconds")
    if isinstance(value, date):
        return value.isoformat()
    return value


def clean(items, drop=()):
    return [{k: plain(v) for k, v in item.items() if k not in drop} for item in items]


posts = clean(main.posts, drop=("created_at",))
for post, source in zip(posts, main.posts):
    # Время храним как «сколько часов назад», чтобы в демо новости всегда были свежими.
    post["hours_ago"] = round((now - source["created_at"]).total_seconds() / 3600, 2)

data = {
    "password": TEST_PASSWORD,
    "positions": main.get_positions(),
    "departments": main.get_departments(),
    "users": clean(main.users, drop=("password",)),
    "applications": clean(main.applications, drop=("password",)),
    "vacations": clean(main.vacations),
    "documents": clean(main.documents),
    "posts": posts,
    "wiki_categories": clean(main.wiki_categories),
    "wiki_articles": clean(main.wiki_articles, drop=("created_at", "updated_at")),
    "wiki_history": [],
}

out = Path(__file__).resolve().parent.parent / "frontend2" / "demo-data.json"
out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Готово: {out} ({out.stat().st_size // 1024} КБ)")
