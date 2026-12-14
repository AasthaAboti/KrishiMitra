from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.user import Role


def clean_name(v: str) -> str:
    """Trim and squeeze spaces, so "  Ravi   Kumar " and "Ravi Kumar" are the same name."""
    return " ".join(v.split())


class SignupIn(BaseModel):
    """What the signup form sends. Note: no 'role' field, so nobody can sign up as admin."""

    # The farmer logs in with this name, so it must be unique.
    full_name: str = Field(min_length=2, max_length=60)
    password: str = Field(min_length=8)

    @field_validator("full_name", mode="before")
    @classmethod
    def tidy_name(cls, v):
        return clean_name(v) if isinstance(v, str) else v

    @field_validator("password")
    @classmethod
    def bcrypt_limit(cls, v: str) -> str:
        # bcrypt only uses the first 72 bytes of a password.
        if len(v.encode()) > 72:
            raise ValueError("Password is too long (max 72 bytes)")
        return v


class UserOut(BaseModel):
    """What we send back about a user. Never includes the password hash."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    role: Role
    created_at: datetime


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
