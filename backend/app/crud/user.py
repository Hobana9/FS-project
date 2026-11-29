from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.models import User


def create_user(
    db: Session,
    *,
    username: str,
    display_name: str,
    password_hash: str,
) -> User | None:
    """Создаёт пользователя или возвращает None, если логин занят."""
    statement = (
        insert(User)
        .values(
            username=username,
            display_name=display_name,
            password_hash=password_hash,
        )
        .on_conflict_do_nothing(index_elements=[User.username])
        .returning(User)
    )
    user = db.scalars(statement).one_or_none()

    if user is not None:
        db.commit()

    return user


def get_user_by_username(db: Session, username: str) -> User | None:
    return db.scalar(select(User).where(User.username == username))