from datetime import UTC

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import ACCESS_TOKEN_SECONDS, hash_password
from app.crud import user as user_crud
from app.db.session import get_db
from app.models import User
from app.schemas.auth import TokenRead, UserLogin, UserRead, UserRegister
from app.services import auth as auth_service

router = APIRouter(prefix='/api/auth', tags=['Авторизация'])
REFRESH_COOKIE = 'refresh_token'
REFRESH_COOKIE_PATH = '/api/auth'


def require_auth_origin(request: Request) -> None:
    origin = request.headers.get('origin')
    trusted_origins = {*settings.cors_origins_list, str(request.base_url).rstrip('/')}

    if origin not in trusted_origins:
        raise HTTPException(status_code=403, detail='Источник запроса не разрешён')


def token_response(response: Response, grant: auth_service.TokenGrant) -> TokenRead:
    response.headers['Cache-Control'] = 'no-store'
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=grant.refresh_token,
        expires=grant.expires_at.astimezone(UTC),
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite='strict',
    )
    return TokenRead(access_token=grant.access_token, expires_in=ACCESS_TOKEN_SECONDS)


@router.post(
    '/register',
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    responses={409: {'description': 'Логин уже занят'}},
    summary='Зарегистрировать пользователя',
)
def register(data: UserRegister, db: Session = Depends(get_db)) -> User:
    user = user_crud.create_user(
        db,
        username=data.username,
        display_name=data.display_name,
        password_hash=hash_password(data.password.get_secret_value()),
    )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail='Этот логин уже занят',
        )

    return user


@router.post(
    '/login',
    dependencies=[Depends(require_auth_origin)],
    summary='Войти в приложение',
)
def login(data: UserLogin, response: Response, db: Session = Depends(get_db)) -> TokenRead:
    grant = auth_service.login(db, data.username, data.password.get_secret_value())
    if grant is None:
        raise HTTPException(status_code=401, detail='Неверный логин или пароль')

    return token_response(response, grant)


@router.post(
    '/refresh',
    dependencies=[Depends(require_auth_origin)],
    summary='Обновить токены',
)
def refresh(
    response: Response,
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),
    db: Session = Depends(get_db),
) -> TokenRead:
    grant = auth_service.refresh(db, refresh_token) if refresh_token else None
    if grant is None:
        raise HTTPException(status_code=401, detail='Сессия недействительна. Войдите снова')

    return token_response(response, grant)


@router.post(
    '/logout',
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
    dependencies=[Depends(require_auth_origin)],
    summary='Завершить текущую сессию',
)
def logout(
    refresh_token: str | None = Cookie(default=None, alias=REFRESH_COOKIE),
    db: Session = Depends(get_db),
) -> Response:
    if refresh_token:
        auth_service.logout(db, refresh_token)

    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.headers['Cache-Control'] = 'no-store'
    response.delete_cookie(
        key=REFRESH_COOKIE,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.auth_cookie_secure,
        samesite='strict',
    )
    return response


@router.get('/me', response_model=UserRead, summary='Текущий пользователь')
def me(response: Response, user: User = Depends(get_current_user)) -> User:
    response.headers['Cache-Control'] = 'no-store'
    return user