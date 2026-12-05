from datetime import UTC, datetime

from fastapi import Depends, HTTPException, Path, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.crud import defect as defect_crud
from app.crud import repair_task as task_crud
from app.crud import upload as upload_crud
from app.db.session import get_db
from app.models import AuthSession, Defect, RepairTask, Upload, User, UserRole


bearer = HTTPBearer(scheme_name='AccessToken', bearerFormat='JWT', auto_error=False)


def authentication_required() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail='Требуется действующий токен доступа',
        headers={'WWW-Authenticate': 'Bearer'},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise authentication_required()

    try:
        user_id, session_id = decode_access_token(credentials.credentials)
    except (InvalidTokenError, ValueError):
        raise authentication_required() from None

    user = db.scalar(
        select(User)
        .join(AuthSession, AuthSession.user_id == User.id)
        .where(
            User.id == user_id,
            AuthSession.id == session_id,
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > datetime.now(UTC),
        )
    )
    if user is None:
        raise authentication_required()

    return user


def require_inspector(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.inspector:
        raise HTTPException(status_code=403, detail='Доступно только инспектору')

    return user


def require_dispatcher(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.dispatcher:
        raise HTTPException(status_code=403, detail='Доступно только диспетчеру')

    return user


def get_upload_or_404(
    upload_id: int = Path(ge=1, description='Идентификатор снимка'),
    db: Session = Depends(get_db),
) -> Upload:
    upload = upload_crud.get_upload(db, upload_id)
    if upload is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Снимок с id={upload_id} не найден',
        )
    return upload


def get_owned_upload(
    user: User = Depends(require_inspector),
    upload: Upload = Depends(get_upload_or_404),
) -> Upload:
    if upload.owner_id != user.id:
        raise HTTPException(status_code=403, detail='Можно изменять только свои снимки')

    return upload


def get_defect_or_404(
    defect_id: int = Path(ge=1, description='Идентификатор дефекта'),
    db: Session = Depends(get_db),
) -> Defect:
    defect = defect_crud.get_defect(db, defect_id)
    if defect is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Дефект с id={defect_id} не найден',
        )
    return defect


def get_task_or_404(
    task_id: int = Path(ge=1, description='Идентификатор задания'),
    db: Session = Depends(get_db),
) -> RepairTask:
    task = task_crud.get_task(db, task_id)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f'Задание с id={task_id} не найдено',
        )
    return task