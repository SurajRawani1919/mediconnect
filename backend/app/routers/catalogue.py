import re

from fastapi import APIRouter, HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from ..deps import Db, Manager, SuperAdmin, TeamUser, audit, found, in_scope, scoped
from ..models import InventoryItem, Medicine, Pharmacist, Pharmacy, User
from ..schemas import MedicineIn, MedicineOut, PharmacistIn, PharmacistOut, PharmacyIn, PharmacyOut

router = APIRouter(tags=["Records"])
LICENCE_FIELDS = ("licence_no", "licence_holder", "licence_valid_until")


def commit(db, conflict: str) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, conflict) from None


@router.get("/pharmacies")
def list_pharmacies(user: TeamUser, db: Db) -> list[PharmacyOut]:
    q = select(Pharmacy).options(selectinload(Pharmacy.pharmacists)).order_by(Pharmacy.id)
    return list(db.scalars(scoped(q, Pharmacy.id, user)))


@router.post("/pharmacies", status_code=201)
def add_pharmacy(body: PharmacyIn, user: SuperAdmin, db: Db) -> PharmacyOut:
    base = re.sub(r"[^a-z0-9]+", "-", body.name.lower()).strip("-") or "pharmacy"
    slug, n = base, 2
    while db.scalar(select(Pharmacy.id).where(Pharmacy.slug == slug)):
        slug, n = f"{base}-{n}", n + 1
    p = Pharmacy(slug=slug, **body.model_dump())
    db.add(p)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That demo licence number is already used") from None
    audit(db, user, "created", "pharmacy", p.name, p.id)
    db.commit()
    return p


@router.put("/pharmacies/{pharmacy_id}")
def edit_pharmacy(pharmacy_id: int, body: PharmacyIn, user: Manager, db: Db) -> PharmacyOut:
    in_scope(user, pharmacy_id)
    p = found(db.get(Pharmacy, pharmacy_id))
    data = body.model_dump()
    if user.role != "super_admin" and any(data[f] != getattr(p, f) for f in LICENCE_FIELDS):
        raise HTTPException(403, "Only a super admin can change licence details")
    for key, value in data.items():
        setattr(p, key, value)  # the slug never changes: printed QR codes point at it
    audit(db, user, "updated", "pharmacy", p.name, p.id)
    commit(db, "That demo licence number is already used")
    return p


@router.delete("/pharmacies/{pharmacy_id}", status_code=204)
def remove_pharmacy(pharmacy_id: int, user: SuperAdmin, db: Db) -> None:
    p = found(db.get(Pharmacy, pharmacy_id))
    db.execute(update(User).where(User.pharmacy_id == p.id).values(active=False, pharmacy_id=None))
    audit(db, user, "deleted", "pharmacy", p.name, p.id)
    db.delete(p)
    db.commit()


@router.get("/pharmacists")
def list_pharmacists(user: TeamUser, db: Db) -> list[PharmacistOut]:
    return list(db.scalars(scoped(select(Pharmacist), Pharmacist.pharmacy_id, user).order_by(Pharmacist.id)))


def one_lead(db, person: Pharmacist) -> None:
    if person.is_lead:
        db.execute(update(Pharmacist).where(Pharmacist.pharmacy_id == person.pharmacy_id, Pharmacist.id != person.id).values(is_lead=False))


@router.post("/pharmacists", status_code=201)
def add_pharmacist(body: PharmacistIn, user: Manager, db: Db) -> PharmacistOut:
    in_scope(user, body.pharmacy_id)
    found(db.get(Pharmacy, body.pharmacy_id))
    person = Pharmacist(**body.model_dump())
    db.add(person)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That demo registration number is already used") from None
    one_lead(db, person)
    audit(db, user, "created", "pharmacist", person.name, person.pharmacy_id)
    db.commit()
    return person


@router.put("/pharmacists/{pharmacist_id}")
def edit_pharmacist(pharmacist_id: int, body: PharmacistIn, user: Manager, db: Db) -> PharmacistOut:
    person = found(db.get(Pharmacist, pharmacist_id))
    in_scope(user, person.pharmacy_id)
    in_scope(user, body.pharmacy_id)
    found(db.get(Pharmacy, body.pharmacy_id))
    for key, value in body.model_dump().items():
        setattr(person, key, value)
    audit(db, user, "updated", "pharmacist", person.name, person.pharmacy_id)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "That demo registration number is already used") from None
    one_lead(db, person)
    db.commit()
    return person


@router.delete("/pharmacists/{pharmacist_id}", status_code=204)
def remove_pharmacist(pharmacist_id: int, user: Manager, db: Db) -> None:
    person = found(db.get(Pharmacist, pharmacist_id))
    in_scope(user, person.pharmacy_id)
    audit(db, user, "deleted", "pharmacist", person.name, person.pharmacy_id)
    db.delete(person)
    db.commit()


@router.get("/medicines")
def list_medicines(user: TeamUser, db: Db) -> list[MedicineOut]:
    return list(db.scalars(select(Medicine).order_by(Medicine.name)))


@router.post("/medicines", status_code=201)
def add_medicine(body: MedicineIn, user: SuperAdmin, db: Db) -> MedicineOut:
    m = Medicine(**body.model_dump())
    db.add(m)
    audit(db, user, "created", "medicine", m.name)
    commit(db, "A medicine with this name already exists")
    return m


@router.put("/medicines/{medicine_id}")
def edit_medicine(medicine_id: int, body: MedicineIn, user: SuperAdmin, db: Db) -> MedicineOut:
    m = found(db.get(Medicine, medicine_id))
    for key, value in body.model_dump().items():
        setattr(m, key, value)
    audit(db, user, "updated", "medicine", m.name)
    commit(db, "A medicine with this name already exists")
    return m


@router.delete("/medicines/{medicine_id}", status_code=204)
def remove_medicine(medicine_id: int, user: SuperAdmin, db: Db) -> None:
    m = found(db.get(Medicine, medicine_id))
    if db.scalar(select(InventoryItem.id).where(InventoryItem.medicine_id == m.id).limit(1)):
        raise HTTPException(409, "Pharmacies still stock this medicine. Remove it from their inventory first")
    audit(db, user, "deleted", "medicine", m.name)
    db.delete(m)
    db.commit()
