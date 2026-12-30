"""Readable without signing in. Batch numbers and reorder levels stay out of these responses."""
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import joinedload, selectinload

from ..deps import Db, found, limit_form
from ..models import InventoryItem, Medicine, Message, Pharmacy
from ..schemas import MedicineOut, MessageIn, PharmacyOut
from ..services import status_of

router = APIRouter(prefix="/public", tags=["Public"])


@router.get("/pharmacies")
def pharmacies(db: Db) -> list[PharmacyOut]:
    return list(db.scalars(select(Pharmacy).options(selectinload(Pharmacy.pharmacists)).order_by(Pharmacy.id)))


@router.get("/pharmacies/{slug}")
def pharmacy(slug: str, db: Db) -> dict:
    p = found(db.scalar(select(Pharmacy).where(Pharmacy.slug == slug)))
    items = db.scalars(select(InventoryItem).where(InventoryItem.pharmacy_id == p.id).options(joinedload(InventoryItem.medicine)))
    stock = [{**MedicineOut.model_validate(i.medicine).model_dump(), "quantity": i.quantity, "expiry_date": i.expiry_date,
              "status": status_of(i)} for i in items]
    return {**PharmacyOut.model_validate(p).model_dump(), "stock": sorted(stock, key=lambda s: s["name"])}


@router.get("/medicines")
def medicines(db: Db) -> list[dict]:
    held: dict[int, list[dict]] = {}
    for i in db.scalars(select(InventoryItem).order_by(InventoryItem.pharmacy_id)):
        held.setdefault(i.medicine_id, []).append(
            {"pharmacy_id": i.pharmacy_id, "quantity": i.quantity, "expiry_date": i.expiry_date, "status": status_of(i)})
    return [{**MedicineOut.model_validate(m).model_dump(), "availability": held.get(m.id, [])}
            for m in db.scalars(select(Medicine).order_by(Medicine.name))]


@router.post("/messages", status_code=201, dependencies=[Depends(limit_form)])
def send_message(body: MessageIn, db: Db) -> dict:
    db.add(Message(**body.model_dump()))
    db.commit()
    return {"ok": True}
