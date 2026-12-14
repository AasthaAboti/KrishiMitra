from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import COOKIE_NAME, get_current_user, require_role
from app.core.security import create_access_token, hash_password, verify_password
from app.database import get_db
from app.models.user import Role, User
from app.schemas.auth import SignupIn, TokenOut, UserOut, clean_name

router = APIRouter(prefix="/auth", tags=["auth"])

# A real hash of a random string: used so a wrong name takes as long as a wrong password.
_DUMMY_HASH = hash_password("timing-attack-dummy")


def _login_response(response: Response, user: User) -> TokenOut:
    """Make a token, put it in an httpOnly cookie, and also return it in the body."""
    token = create_access_token(user.id, user.role.value)
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,  # JavaScript can't read it, so XSS can't steal it
        secure=settings.cookie_secure,  # HTTPS only in production
        samesite="lax",  # not sent on cross-site form posts (CSRF protection)
        max_age=settings.jwt_expire_minutes * 60,
        path="/",
    )
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


def _find_by_name(db: Session, name: str) -> User | None:
    return db.scalar(select(User).where(func.lower(User.full_name) == clean_name(name).lower()))


@router.post("/signup", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def signup(data: SignupIn, response: Response, db: Session = Depends(get_db)):
    taken = HTTPException(
        status.HTTP_409_CONFLICT,
        "This name is already taken. Add your village or a number, e.g. "
        f"\"{data.full_name} Nashik\" or \"{data.full_name} 2\".",
    )
    if _find_by_name(db, data.full_name):
        raise taken
    user = User(
        full_name=data.full_name,
        hashed_password=hash_password(data.password),
        role=Role.farmer,  # everyone starts as a farmer; only an admin can change roles
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # someone signed up with the same name at the same moment
        db.rollback()
        raise taken
    db.refresh(user)
    return _login_response(response, user)


@router.post("/login", response_model=TokenOut)
def login(
    response: Response,
    form: OAuth2PasswordRequestForm = Depends(),  # fields: username (= the farmer's name), password
    db: Session = Depends(get_db),
):
    user = _find_by_name(db, form.username)
    # Same error for "no such name" and "wrong password", so attackers can't tell which names exist.
    password_ok = verify_password(form.password, user.hashed_password if user else _DUMMY_HASH)
    if not user or not password_ok:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect name or password")
    return _login_response(response, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response):
    response.delete_cookie(COOKIE_NAME, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.get("/admin/users", response_model=list[UserOut])
def list_users(
    _admin: User = Depends(require_role(Role.admin)),
    db: Session = Depends(get_db),
):
    """Admin only: example of a role-protected route."""
    return db.scalars(select(User).order_by(User.id)).all()
