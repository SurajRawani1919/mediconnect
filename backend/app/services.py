from datetime import date, datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from .deps import scoped
from .models import InventoryItem, Pharmacy, StockUpdate, User

EXPIRY_WARNING_DAYS = 60
COUNT_DUE_DAYS = 7


def status_of(item: InventoryItem) -> str:
    if item.expiry_date < date.today():
        return "expired"
    if item.quantity == 0:
        return "out"
    return "low" if item.quantity <= item.reorder_level else "in"


def item_out(item: InventoryItem) -> dict:
    return {
        "id": item.id, "pharmacy_id": item.pharmacy_id, "medicine_id": item.medicine_id, "batch_no": item.batch_no,
        "quantity": item.quantity, "reorder_level": item.reorder_level, "expiry_date": item.expiry_date,
        "status": status_of(item),
    }


def inventory_for(db: Session, user: User) -> list[InventoryItem]:
    q = select(InventoryItem).options(joinedload(InventoryItem.medicine), joinedload(InventoryItem.pharmacy))
    return list(db.scalars(scoped(q, InventoryItem.pharmacy_id, user).order_by(InventoryItem.id)))


def utc(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)


def count_due(p: Pharmacy) -> bool:
    return p.last_inventory_update is None or utc(p.last_inventory_update) < datetime.now(timezone.utc) - timedelta(days=COUNT_DUE_DAYS)


def alerts_for(db: Session, user: User) -> list[dict]:
    out = []
    for p in db.scalars(scoped(select(Pharmacy), Pharmacy.id, user).order_by(Pharmacy.id)):
        if count_due(p):
            out.append({"key": f"count-{p.id}", "kind": "count", "pharmacy_id": p.id, "title": "Weekly count is due", "detail": p.name})
        if (left := (p.licence_valid_until - date.today()).days) <= EXPIRY_WARNING_DAYS:
            out.append({"key": f"licence-{p.id}", "kind": "licence", "pharmacy_id": p.id,
                        "title": "Demo licence has lapsed" if left < 0 else f"Demo licence ends in {left} days", "detail": p.name})
    for i in inventory_for(db, user):
        left, status = (i.expiry_date - date.today()).days, status_of(i)
        title = None
        if status == "expired":
            kind, title = "expired", f"{i.medicine.name} has expired"
        elif status == "out":
            kind, title = "out", f"{i.medicine.name} is out of stock"
        elif left <= EXPIRY_WARNING_DAYS:
            kind, title = "expiring", f"{i.medicine.name} expires in {left} days"
        elif status == "low":
            kind, title = "low", f"{i.medicine.name} is low, {i.quantity} left"
        if title:
            out.append({"key": f"{kind}-{i.id}", "kind": kind, "pharmacy_id": i.pharmacy_id, "title": title, "detail": i.pharmacy.name})
    order = ["count", "expired", "out", "licence", "expiring", "low"]
    return sorted(out, key=lambda a: order.index(a["kind"]))


def overview_for(db: Session, user: User) -> dict:
    items = inventory_for(db, user)
    pharmacies = list(db.scalars(scoped(select(Pharmacy), Pharmacy.id, user).order_by(Pharmacy.id)))
    totals = dict.fromkeys(("in", "low", "out", "expired"), 0)
    rows = {p.id: {"id": p.id, "name": p.name, "last_update": p.last_inventory_update and utc(p.last_inventory_update),
                   "due": count_due(p), "units": 0, **totals} for p in pharmacies}
    categories: dict[str, int] = {}
    value = 0.0
    for i in items:
        s = status_of(i)
        totals[s] += 1
        rows[i.pharmacy_id][s] += 1
        rows[i.pharmacy_id]["units"] += i.quantity
        categories[i.medicine.category] = categories.get(i.medicine.category, 0) + i.quantity
        value += i.quantity * float(i.medicine.mrp)
    # Each point is every pharmacy's most recent count on that day
    counts = list(db.scalars(scoped(select(StockUpdate), StockUpdate.pharmacy_id, user).order_by(StockUpdate.created_at)))
    weekly = []
    for week in range(7, -1, -1):
        end = datetime.now(timezone.utc) - timedelta(days=7 * week)
        latest = {c.pharmacy_id: c.total_units for c in counts if utc(c.created_at) <= end}
        if latest:
            weekly.append({"date": end.date(), "units": sum(latest.values())})
    return {
        "lines": len(items), "units": sum(i.quantity for i in items), "value": round(value, 2), "statuses": totals,
        "by_pharmacy": list(rows.values()), "weekly": weekly,
        "by_category": sorted(({"category": c, "units": u} for c, u in categories.items()), key=lambda c: -c["units"]),
    }
