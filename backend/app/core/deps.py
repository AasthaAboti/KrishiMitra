import jwt
from fastapi import Cookie, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.database import get_db
from app.models.user import Role, User

COOKIE_NAME = "access_token"

# Reads "Authorization: Bearer <token>" (used by Swagger docs and tests).
# auto_error=False so we can fall back to the cookie (used by the web app).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login", auto_error=False)

UNAUTHORIZED = HTTPException(
    status_code=status.HTTP_401_UNAUTHORIZED,
    detail="Not logged in or session expired",
    headers={"WWW-Authenticate": "Bearer"},
)


def get_current_user(
    bearer: str | None = Depends(oauth2_scheme),
    cookie: str | None = Cookie(default=None, alias=COOKIE_NAME),
    db: Session = Depends(get_db),
) -> User:
    """Any route that adds `user = Depends(get_current_user)` requires login."""
    token = bearer or cookie
    if not token:
        raise UNAUTHORIZED
    try:
        payload = decode_access_token(token)
        user_id = int(payload["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise UNAUTHORIZED
    user = db.get(User, user_id)
    if user is None:  # user was deleted after the token was issued
        raise UNAUTHORIZED
    return user


def require_role(*roles: Role):
    """Usage: Depends(require_role(Role.admin)) -> only admins get through."""

    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "You don't have access to this")
        return user

    return checker
