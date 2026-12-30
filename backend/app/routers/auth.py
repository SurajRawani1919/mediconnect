from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select

from ..deps import CurrentUser, Db, audit, found, limit_form
from ..models import Pharmacy, User
from ..schemas import LoginIn, NameIn, PasswordIn, RegisterIn, TokenOut, UserOut
from ..security import DUMMY_HASH, account_limiter, hasher, login_limiter, make_token

router = APIRouter(tags=["Account"])


@router.post("/auth/login")
def login(body: LoginIn, request: Request, db: Db) -> TokenOut:
    key = f"{body.email}:{request.client.host if request.client else ''}"
    if not login_limiter.hit(key) or not account_limiter.hit(body.email):
        raise HTTPException(429, "Too many attempts. Try again in five minutes")
    user = db.scalar(select(User).where(User.email == body.email))
    valid = hasher.verify(body.password, user.password_hash if user else DUMMY_HASH)
    if not user or not valid or not user.active:
        raise HTTPException(401, "That email and password do not match")
    login_limiter.clear(key)
    return TokenOut(access_token=make_token(user), user=UserOut.model_validate(user))


@router.post("/auth/register", status_code=201, dependencies=[Depends(limit_form)])
def register(body: RegisterIn, db: Db) -> TokenOut:
    """Public sign-up only ever creates a customer. Team accounts come from an owner or admin."""
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise HTTPException(409, "An account with this email already exists")
    user = User(name=body.name, email=body.email, password_hash=hasher.hash(body.password), role="customer", saved=[])
    db.add(user)
    db.commit()
    return TokenOut(access_token=make_token(user), user=UserOut.model_validate(user))


@router.get("/auth/me")
def me(user: CurrentUser) -> UserOut:
    return user


@router.patch("/auth/me")
def rename(body: NameIn, user: CurrentUser, db: Db) -> UserOut:
    user.name = body.name
    db.commit()
    return user


@router.post("/auth/password")
def change_password(body: PasswordIn, user: CurrentUser, db: Db) -> TokenOut:
    if not hasher.verify(body.current, user.password_hash):
        raise HTTPException(400, "Your current password is not right")
    user.password_hash = hasher.hash(body.new)
    user.token_version += 1  # signs out every other session
    audit(db, user, "updated", "password", "Changed their password", user.pharmacy_id)
    db.commit()
    return TokenOut(access_token=make_token(user), user=UserOut.model_validate(user))


@router.put("/account/saved/{pharmacy_id}")
def save(pharmacy_id: int, user: CurrentUser, db: Db) -> UserOut:
    found(db.get(Pharmacy, pharmacy_id))
    user.saved = sorted({*user.saved, pharmacy_id})
    db.commit()
    return user


@router.delete("/account/saved/{pharmacy_id}")
def unsave(pharmacy_id: int, user: CurrentUser, db: Db) -> UserOut:
    user.saved = [p for p in user.saved if p != pharmacy_id]
    db.commit()
    return user
