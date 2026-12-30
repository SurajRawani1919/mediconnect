from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import joinedload

from ..deps import Db, StockManager, TeamUser, audit, found, in_scope, scoped
from ..models import InventoryItem, Medicine, Pharmacy, StockUpdate, now
from ..schemas import InventoryIn, InventoryPatch, StockUpdateIn, StockUpdateOut
from ..services import alerts_for, inventory_for, item_out, overview_for

router = APIRouter(tags=["Stock"])


@router.get("/inventory")
def list_inventory(user: TeamUser, db: Db) -> list[dict]:
    return [item_out(i) for i in inventory_for(db, user)]


@router.post("/inventory", status_code=201)
def add_item(body: InventoryIn, user: StockManager, db: Db) -> dict:
    in_scope(user, body.pharmacy_id)
    p = found(db.get(Pharmacy, body.pharmacy_id))
    m = found(db.get(Medicine, body.medicine_id))
    item = InventoryItem(**body.model_dump())
    db.add(item)
    p.last_inventory_update = now()
    audit(db, user, "created", "inventory", f"{m.name}, {body.quantity} units", p.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This pharmacy already stocks that medicine") from None
    return item_out(item)


@router.patch("/inventory/{item_id}")
def edit_item(item_id: int, body: InventoryPatch, user: TeamUser, db: Db) -> dict:
    item = found(db.get(InventoryItem, item_id))
    in_scope(user, item.pharmacy_id)
    data = body.model_dump(exclude_none=True)
    if user.role == "staff" and set(data) - {"quantity"}:
        raise HTTPException(403, "Staff can only change the quantity")
    before = item.quantity
    for key, value in data.items():
        setattr(item, key, value)
    item.pharmacy.last_inventory_update = now()
    change = f", {before} to {item.quantity} units" if before != item.quantity else ""
    audit(db, user, "updated", "inventory", item.medicine.name + change, item.pharmacy_id)
    db.commit()
    return item_out(item)


@router.delete("/inventory/{item_id}", status_code=204)
def remove_item(item_id: int, user: StockManager, db: Db) -> None:
    item = found(db.get(InventoryItem, item_id))
    in_scope(user, item.pharmacy_id)
    audit(db, user, "deleted", "inventory", item.medicine.name, item.pharmacy_id)
    db.delete(item)
    db.commit()


@router.get("/stock-updates")
def list_updates(user: TeamUser, db: Db) -> list[StockUpdateOut]:
    q = scoped(select(StockUpdate), StockUpdate.pharmacy_id, user)
    return list(db.scalars(q.order_by(StockUpdate.created_at.desc()).limit(100)))


@router.post("/stock-updates", status_code=201)
def submit_count(body: StockUpdateIn, user: TeamUser, db: Db) -> StockUpdateOut:
    in_scope(user, body.pharmacy_id)
    p = found(db.get(Pharmacy, body.pharmacy_id))
    counted = {line.inventory_id: line.quantity for line in body.lines}
    items = list(db.scalars(select(InventoryItem).where(InventoryItem.id.in_(counted), InventoryItem.pharmacy_id == p.id)
                            .options(joinedload(InventoryItem.medicine)).with_for_update(of=InventoryItem)))
    if len(items) != len(counted):
        raise HTTPException(400, "Some lines no longer exist. Reload and count again")
    changes = []
    for item in items:
        if item.quantity != counted[item.id]:
            changes.append({"medicine": item.medicine.name, "before": item.quantity, "after": counted[item.id]})
            item.quantity = counted[item.id]
    db.flush()
    total = db.scalar(select(func.coalesce(func.sum(InventoryItem.quantity), 0)).where(InventoryItem.pharmacy_id == p.id))
    p.last_inventory_update = now()
    record = StockUpdate(pharmacy_id=p.id, author=user.name, note=body.note, changes=changes, total_units=total, created_at=p.last_inventory_update)
    db.add(record)
    audit(db, user, "counted", "inventory", f"Weekly count, {len(counted)} lines checked, {len(changes)} changed", p.id)
    db.commit()
    return record


@router.get("/overview")
def overview(user: TeamUser, db: Db) -> dict:
    return overview_for(db, user)


@router.get("/alerts")
def alerts(user: TeamUser, db: Db) -> list[dict]:
    return alerts_for(db, user)
