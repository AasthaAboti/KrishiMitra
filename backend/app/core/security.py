from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from app.core.config import settings


# --- Passwords ---
def hash_password(password: str) -> str:
    # bcrypt adds a random "salt", so two users with the same password get different hashes.
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())


# --- JWT tokens ---
def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),  # who the token belongs to
        "role": role,
        "iat": now,  # issued at
        "exp": now + timedelta(minutes=settings.jwt_expire_minutes),  # expiry
    }
    # Signed with our secret: anyone can read it, nobody can change it without breaking the signature.
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict:
    # Raises jwt.InvalidTokenError if the signature is wrong or the token has expired.
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
