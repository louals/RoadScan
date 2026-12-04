"""Cookie-backed login, registration, logout, and request identity checks."""

import os
from datetime import datetime, timedelta, timezone

import jwt
from collections import defaultdict
import time
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from database import get_db
from models import User
from schemas import AuthSessionResponse, UserRegister, UserResponse

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])
password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)
ALGORITHM = "HS256"
DEFAULT_TOKEN_MINUTES = 30
AUTH_COOKIE_NAME = "roadscan_access_token"

_RATE_LIMIT_BUCKET = defaultdict(list)


def _enforce_rate_limit(key: str, max_calls: int = 10, window_sec: int = 60):
    """Slow repeated credential attempts from a single client process."""
    now = time.time()
    _RATE_LIMIT_BUCKET[key] = [t for t in _RATE_LIMIT_BUCKET[key] if now - t < window_sec]
    if len(_RATE_LIMIT_BUCKET[key]) >= max_calls:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many authentication attempts. Please slow down and try again in a minute.",
        )
    _RATE_LIMIT_BUCKET[key].append(now)


def _jwt_secret() -> str:
    """Require a strong deployment secret before issuing or validating tokens."""
    secret = os.getenv("JWT_SECRET_KEY", "")
    if len(secret) < 32:
        raise HTTPException(status_code=503, detail="Authentication is not configured on this server.")
    return secret


def _allowed_frontend_origins() -> set[str]:
    """Use the same explicit-origin list for CORS and cookie-authenticated writes."""
    raw_origins = os.getenv("FRONTEND_ORIGINS", "")
    if not raw_origins.strip():
        return {"http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3001", "http://127.0.0.1:3001"}
    return {origin.strip().rstrip("/") for origin in raw_origins.split(",") if origin.strip()}


def _validate_browser_origin(request: Request) -> None:
    """Reject browser writes that bypass the explicit CORS origin allowlist."""
    origin = request.headers.get("origin")
    if origin and origin.rstrip("/") not in _allowed_frontend_origins():
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Request origin is not allowed.")


def get_current_user(
    request: Request,
    bearer_token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the HttpOnly cookie first and accept bearer auth for API clients."""
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired login. Please sign in again.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        cookie_token = request.cookies.get(AUTH_COOKIE_NAME)
        if cookie_token and request.method not in {"GET", "HEAD", "OPTIONS"}:
            _validate_browser_origin(request)
        token = cookie_token or bearer_token
        if not token:
            raise unauthorized
        payload = jwt.decode(token, _jwt_secret(), algorithms=[ALGORITHM])
        user_id = int(payload["sub"])
    except HTTPException:
        raise
    except (jwt.PyJWTError, KeyError, TypeError, ValueError):
        raise unauthorized
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise unauthorized
    return user


def _issue_token(user: User) -> tuple[str, AuthSessionResponse]:
    """Create a short-lived signed token while keeping it out of JSON responses."""
    minutes = max(1, int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", DEFAULT_TOKEN_MINUTES)))
    expires = datetime.now(timezone.utc) + timedelta(minutes=minutes)
    token = jwt.encode({"sub": str(user.id), "exp": expires}, _jwt_secret(), algorithm=ALGORITHM)
    return token, AuthSessionResponse(expires_in=minutes * 60, user=user)


def _set_auth_cookie(response: Response, token: str, max_age: int) -> None:
    """Keep the bearer token inaccessible to JavaScript and send it only over HTTPS."""
    response.set_cookie(
        key=AUTH_COOKIE_NAME,
        value=token,
        max_age=max_age,
        httponly=True,
        secure=True,
        samesite="none",
        path="/",
    )


@router.post("/register", response_model=AuthSessionResponse, status_code=status.HTTP_201_CREATED)
def register(user_data: UserRegister, request: Request, response: Response, db: Session = Depends(get_db)):
    """Create a citizen account and establish its browser session cookie."""
    _validate_browser_origin(request)
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(f"reg_{client_ip}", max_calls=6, window_sec=60)
    _jwt_secret()

    email = str(user_data.email).strip().lower()
    existing = db.query(User).filter(User.email.ilike(email)).first()
    if existing:
        raise HTTPException(status_code=409, detail="An account already exists for this email. Sign in or contact support to activate it.")

    admin_emails = {item.strip().lower() for item in os.getenv("ADMIN_EMAILS", "").split(",") if item.strip()}
    assigned_role = "admin" if email in admin_emails else "citizen"

    user = User(
        email=email,
        username=user_data.username.strip(),
        password_hash=password_hash.hash(user_data.password),
        role=assigned_role,
        points=0,
        level="Beginner",
        created_at=datetime.now(timezone.utc),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token, session = _issue_token(user)
    _set_auth_cookie(response, token, session.expires_in)
    return session


@router.post("/login", response_model=AuthSessionResponse)
def login(request: Request, response: Response, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Verify credentials and set an HttpOnly session cookie on success."""
    _validate_browser_origin(request)
    client_ip = request.client.host if request.client else "unknown"
    _enforce_rate_limit(f"login_{client_ip}", max_calls=12, window_sec=60)

    user = db.query(User).filter(User.email.ilike(form.username.strip())).first()
    if user is None or not user.password_hash or not password_hash.verify(form.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email or password is incorrect.", headers={"WWW-Authenticate": "Bearer"})
    token, session = _issue_token(user)
    _set_auth_cookie(response, token, session.expires_in)
    return session


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request) -> Response:
    """Expire the browser's session cookie on sign out."""
    _validate_browser_origin(request)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    response.delete_cookie(
        key=AUTH_COOKIE_NAME,
        path="/",
        httponly=True,
        secure=True,
        samesite="none",
    )
    return response


@router.get("/me", response_model=UserResponse)
def read_current_user(user: User = Depends(get_current_user)):
    """Return the identity attached to the active browser or bearer session."""
    return user
