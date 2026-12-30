from fastapi import APIRouter, HTTPException
from sqlalchemy import select

from ..deps import Db, Manager, SuperAdmin, audit, found, in_scope, scoped
from ..models import AuditLog, Message, Pharmacy, User
from ..schemas import ActiveIn, AuditOut, MessageOut, ResolvedIn, TeamIn, UserOut
from ..security import hasher

router = APIRouter(tags=["Administration"])


@router.get("/audit")
def audit_log(user: Manager, db: Db) -> list[AuditOut]:
    q = scoped(select(AuditLog), AuditLog.pharmacy_id, user)
    return list(db.scalars(q.order_by(AuditLog.created_at.desc(), AuditLog.id.desc()).limit(500)))


@router.get("/users")
def list_users(user: Manager, db: Db) -> list[UserOut]:
    return list(db.scalars(scoped(select(User), User.pharmacy_id, user).order_by(User.id)))


@router.post("/users", status_code=201)
def add_user(body: TeamIn, user: Manager, db: Db) -> UserOut:
    if user.role == "owner" and body.role not in ("pharmacist", "staff"):
        raise HTTPException(403, "Owners can add pharmacists and staff")
    if body.role in ("owner", "pharmacist", "staff"):
        if body.pharmacy_id is None:
            raise HTTPException(400, "Choose a pharmacy for this role")
        in_scope(user, body.pharmacy_id)
        found(db.get(Pharmacy, body.pharmacy_id))
    else:
        body.pharmacy_id = None
    if db.scalar(select(User.id).where(User.email == body.email)):
        raise HTTPException(409, "An account with this email already exists")
    person = User(name=body.name, email=body.email, role=body.role, pharmacy_id=body.pharmacy_id,
                  password_hash=hasher.hash(body.password), saved=[])
    db.add(person)
    audit(db, user, "created", "account", f"{person.name}, {person.role.replace('_', ' ')}", person.pharmacy_id)
    db.commit()
    return person


@router.patch("/users/{user_id}")
def set_active(user_id: int, body: ActiveIn, user: Manager, db: Db) -> UserOut:
    person = found(db.get(User, user_id))
    if user.role != "super_admin":
        in_scope(user, person.pharmacy_id or 0)
        if person.role not in ("pharmacist", "staff"):
            raise HTTPException(403, "Owners can manage pharmacists and staff")
    if person.id == user.id:
        raise HTTPException(400, "You cannot switch off your own account")
    if body.active and person.role in ("owner", "pharmacist", "staff") and person.pharmacy_id is None:
        raise HTTPException(400, "This account's pharmacy was removed")
    person.active = body.active
    person.token_version += 1
    audit(db, user, "updated", "account", f"{person.name} switched {'on' if body.active else 'off'}", person.pharmacy_id)
    db.commit()
    return person


@router.get("/messages")
def messages(user: SuperAdmin, db: Db) -> list[MessageOut]:
    return list(db.scalars(select(Message).order_by(Message.created_at.desc()).limit(200)))


@router.patch("/messages/{message_id}")
def resolve(message_id: int, body: ResolvedIn, user: SuperAdmin, db: Db) -> MessageOut:
    m = found(db.get(Message, message_id))
    m.resolved = body.resolved
    db.commit()
    return m
