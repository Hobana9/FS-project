from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, SecretStr, StringConstraints

from app.models import UserRole


Username = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        min_length=3,
        max_length=32,
        pattern=r'^[A-Za-z0-9][A-Za-z0-9_.-]*$',
    ),
]

DisplayName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)
]


class UserRegister(BaseModel):
    model_config = ConfigDict(extra='forbid')

    username: Username
    display_name: DisplayName
    password: SecretStr = Field(min_length=15, max_length=128)


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    username: str
    display_name: str
    role: UserRole