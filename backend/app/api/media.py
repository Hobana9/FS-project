import re

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse

from app.api.deps import get_current_user
from app.core.config import settings


router = APIRouter(
    prefix='/media',
    tags=['Фотографии'],
    dependencies=[Depends(get_current_user)],
)


@router.get('/{filename}', response_class=FileResponse, summary='Получить фотографию')
def get_photo(filename: str) -> FileResponse:
    if not re.fullmatch(r'[a-z0-9-]{1,120}\.(?:jpg|png)', filename):
        raise HTTPException(status_code=404, detail='Фотография не найдена')

    root = settings.media_root
    path = (root / filename).resolve()
    if path.parent != root or not path.is_file():
        raise HTTPException(status_code=404, detail='Фотография не найдена')

    return FileResponse(
        path,
        media_type='image/png' if filename.endswith('.png') else 'image/jpeg',
        headers={'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'},
    )