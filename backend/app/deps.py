from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .db import get_db
from .models import AuditLog, User
from .security import form_limiter, read_token

Db = Annotated[Session, Depends(get_db)]
bearer = HTTPBearer(auto_error=False)


def current_user(db: Db, creds: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> User:
    denied = HTTPException(401, "Please sign in again", {"WWW-Authenticate": "Bearer"})
    if not creds:
        raise denied
    try:
        claims = read_token(creds.credentials)
        user = db.get(User, int(claims["sub"]))
    except (jwt.PyJWTError, ValueError):
        raise denied from None
    if not user or not user.active or claims.get("ver") != user.token_version:
        raise denied
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def allow(*roles: str):
    def check(user: CurrentUser) -> User:
        if user.role not in roles:
            raise HTTPException(403, "Your role cannot do this")
        return user

    return Depends(check)


TeamUser = Annotated[User, allow("super_admin", "owner", "pharmacist", "staff")]
StockManager = Annotated[User, allow("super_admin", "owner", "pharmacist")]
Manager = Annotated[User, allow("super_admin", "owner")]
SuperAdmin = Annotated[User, allow("super_admin")]


def limit_form(request: Request) -> None:
    if not form_limiter.hit(f"{request.url.path}:{request.client.host if request.client else ''}"):
        raise HTTPException(429, "Too many requests. Try again in a few minutes")


def in_scope(user: User, pharmacy_id: int) -> None:
    """404, not 403: another pharmacy's records should look like they do not exist."""
    if user.role != "super_admin" and user.pharmacy_id != pharmacy_id:
        raise HTTPException(404, "Not found")


def scoped(query, column, user: User):
    return query if user.role == "super_admin" else query.where(column == user.pharmacy_id)


def found(record):
    if record is None:
        raise HTTPException(404, "Not found")
    return record


def audit(db: Session, user: User, action: str, entity: str, detail: str, pharmacy_id: int | None = None) -> None:
    db.add(AuditLog(actor=user.name, role=user.role, action=action, entity=entity, detail=detail[:300], pharmacy_id=pharmacy_id))
