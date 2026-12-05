"""Создание таблиц и обновление схемы базы данных.

Запуск из каталога backend: python -m app.db.init_db
"""

from sqlalchemy import text

from app.db.base import Base
from app.db.session import engine

# Импорт регистрирует модели в метаданных SQLAlchemy.
import app.models  # noqa: F401


def create_tables() -> None:
    with engine.begin() as connection:
        Base.metadata.create_all(bind=connection)
        connection.execute(text(
            'ALTER TABLE uploads ADD COLUMN IF NOT EXISTS owner_id INTEGER '
            'REFERENCES users (id) ON DELETE SET NULL'
        ))
        connection.execute(text(
            'CREATE INDEX IF NOT EXISTS ix_uploads_owner_id ON uploads (owner_id)'
        ))


if __name__ == '__main__':
    create_tables()
    print('Таблицы созданы:', ', '.join(sorted(Base.metadata.tables)))