import os
from datetime import datetime, timedelta
from typing import Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import JWTError, jwt
from passlib.context import CryptContext
from sqlalchemy.orm import Session

import models
from database import SessionLocal

# --- Konfigurasi ---
# Di server online, set JWT_SECRET (dan APP_ENV=production) lewat environment variable.
DEFAULT_SECRET = "ganti-dengan-secret-key-yang-panjang-dan-acak"
SECRET_KEY = os.getenv("JWT_SECRET", DEFAULT_SECRET)
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # token berlaku 1 hari

IS_PRODUCTION = os.getenv("APP_ENV", "").lower() == "production"

if SECRET_KEY == DEFAULT_SECRET:
    if IS_PRODUCTION:
        # Server online tidak boleh jalan dengan secret bawaan (token bisa dipalsukan siapa saja)
        raise RuntimeError("JWT_SECRET belum diset. Set environment variable JWT_SECRET sebelum menjalankan server.")
    print("[peringatan] JWT_SECRET memakai nilai bawaan. Aman untuk lokal, JANGAN dipakai di server online.")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer()


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    return pwd_context.verify(plain_password, password_hash)


def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> models.User:
    """Ambil user yang sedang login dari token Bearer di header Authorization."""
    token = credentials.credentials
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token tidak valid atau sudah kedaluwarsa",
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: Optional[int] = payload.get("user_id")
        if user_id is None:
            raise unauthorized
    except JWTError:
        raise unauthorized

    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user is None:
        raise unauthorized
    return user


def require_role(*allowed_roles: str):
    """
    Dependency factory untuk membatasi endpoint hanya bisa diakses role tertentu.
    Contoh pemakaian: Depends(require_role("admin"))
                       Depends(require_role("admin", "kenshi"))
    """
    def role_checker(current_user: models.User = Depends(get_current_user)) -> models.User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Kamu tidak punya akses ke fitur ini",
            )
        return current_user
    return role_checker


def seed_admin(db: Session):
    """Buat satu akun admin default kalau belum ada admin sama sekali di database."""
    existing_admin = db.query(models.User).filter(models.User.role == "admin").first()
    if existing_admin:
        return

    admin_username = os.getenv("ADMIN_USERNAME", "admin")
    admin_password = os.getenv("ADMIN_PASSWORD", "admin123")

    if IS_PRODUCTION and admin_password == "admin123":
        raise RuntimeError("ADMIN_PASSWORD belum diset. Set environment variable ADMIN_PASSWORD (bukan admin123).")

    admin = models.User(
        username=admin_username,
        password_hash=hash_password(admin_password),
        role="admin",
    )
    db.add(admin)
    db.commit()
    print(f"[seed] Akun admin default dibuat -> username: {admin_username}")