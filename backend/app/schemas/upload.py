from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import UploadStatus


class UploadBase(BaseModel):
    """Данные снимка перед сохранением."""

    street: str = Field(min_length=1, max_length=200, description='Улица')
    section: str = Field(min_length=1, max_length=200, description='Участок или ориентир')
    captured_at: date = Field(description='Дата съёмки')
    uploaded_by: str = Field(min_length=1, max_length=200, description='Кто загрузил снимок')

    @field_validator('captured_at')
    @classmethod
    def captured_at_not_in_future(cls, value: date) -> date:
        if value > date.today():
            raise ValueError('Дата съёмки не может быть в будущем')
        return value


class UploadCreate(UploadBase):
    """Данные для создания записи о снимке."""

    owner_id: int = Field(ge=1)
    photo_url: str = Field(min_length=1, max_length=500, description='Ссылка на фотографию')


class UploadUpdate(BaseModel):
    """Передаются только поля, которые нужно поменять."""

    model_config = ConfigDict(extra='forbid')

    street: str | None = Field(default=None, min_length=1, max_length=200)
    section: str | None = Field(default=None, min_length=1, max_length=200)
    captured_at: date | None = None
    status: UploadStatus | None = None

    @field_validator('captured_at')
    @classmethod
    def captured_at_not_in_future(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError('Дата съёмки не может быть в будущем')
        return value


class UploadRead(BaseModel):
    """Снимок в ответе API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    street: str
    section: str
    captured_at: date
    uploaded_by: str
    owner_id: int | None
    photo_url: str
    status: UploadStatus
    defect_count: int
    created_at: datetime