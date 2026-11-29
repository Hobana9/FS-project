from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import (
    REFRESH_SESSION_DAYS,
    create_access_token,
    create_refresh_token,
    hash_refresh_token,
    verify_password,
)
from app.crud.user import get_user_by_username
from app.models import AuthSession, RefreshToken


@dataclass(frozen=True)
class TokenGrant:
    access_token: str
    refresh_token: str
    expires_at: datetime


def _issue_tokens(db: Session, session: AuthSession) -> TokenGrant:
    raw_token = create_refresh_token()
    db.add(
        RefreshToken(
            token_hash=hash_refresh_token(raw_token),
            session_id=session.id,
        )
    )
    return TokenGrant(
        access_token=create_access_token(session.user_id, session.id),
        refresh_token=raw_token,
        expires_at=session.expires_at,
    )


def _lock_session(db: Session, token_hash: str) -> AuthSession | None:
    session_id = db.scalar(
        select(RefreshToken.session_id).where(RefreshToken.token_hash == token_hash)
    )
    if session_id is None:
        return None

    return db.get(AuthSession, session_id, with_for_update=True)


def login(db: Session, username: str, password: str) -> TokenGrant | None:
    user = get_user_by_username(db, username)
    password_hash = user.password_hash if user is not None else None

    if not verify_password(password, password_hash) or user is None:
        return None

    session = AuthSession(
        user_id=user.id,
        expires_at=datetime.now(UTC) + timedelta(days=REFRESH_SESSION_DAYS),
    )
    db.add(session)
    db.flush()
    grant = _issue_tokens(db, session)
    db.commit()
    return grant


def refresh(db: Session, raw_token: str) -> TokenGrant | None:
    token_hash = hash_refresh_token(raw_token)
    session = _lock_session(db, token_hash)
    now = datetime.now(UTC)

    if session is None or session.revoked_at is not None or session.expires_at <= now:
        return None

    # Читаем запись после блокировки сессии, чтобы видеть результат другой транзакции.
    token = db.get(RefreshToken, token_hash)
    if token is None:
        return None

    if token.used_at is not None:
        session.revoked_at = now
        db.commit()
        return None

    token.used_at = now
    grant = _issue_tokens(db, session)
    db.commit()
    return grant


def logout(db: Session, raw_token: str) -> None:
    session = _lock_session(db, hash_refresh_token(raw_token))
    if session is not None and session.revoked_at is None:
        session.revoked_at = datetime.now(UTC)
        db.commit()