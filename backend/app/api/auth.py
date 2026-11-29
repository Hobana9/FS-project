from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.crud import user as user_crud
from app.db.session import get_db
from app.models import User
from app.schemas.auth import UserRead, UserRegister

router = APIRouter(prefix='/api/auth', tags=['Авторизация'])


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