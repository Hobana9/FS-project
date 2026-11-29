from datetime import UTC, datetime, timedelta
from hashlib import sha256
from secrets import token_urlsafe
from uuid import UUID, uuid4

import jwt
from pwdlib import PasswordHash

from app.core.config import settings


ACCESS_TOKEN_SECONDS = 15 * 60
REFRESH_SESSION_DAYS = 7
JWT_ALGORITHM = 'HS256'
JWT_ISSUER = 'road-marking-control'
JWT_AUDIENCE = 'road-marking-api'

password_hasher = PasswordHash.recommended()
dummy_password_hash = password_hasher.hash(token_urlsafe(32))


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, stored_hash: str | None) -> bool:
    verified = password_hasher.verify(password, stored_hash or dummy_password_hash)
    return stored_hash is not None and verified


def create_access_token(user_id: int, session_id: UUID) -> str:
    now = datetime.now(UTC)
    payload = {
        'sub': str(user_id),
        'sid': str(session_id),
        'jti': str(uuid4()),
        'iss': JWT_ISSUER,
        'aud': JWT_AUDIENCE,
        'iat': now,
        'exp': now + timedelta(seconds=ACCESS_TOKEN_SECONDS),
    }
    return jwt.encode(
        payload, settings.jwt_secret.get_secret_value(), algorithm=JWT_ALGORITHM
    )


def create_refresh_token() -> str:
    return token_urlsafe(32)


def hash_refresh_token(token: str) -> str:
    return sha256(token.encode('utf-8')).hexdigest()