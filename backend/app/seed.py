"""Loads the fictional demo data into an empty database: python -m app.seed"""
import json
import os
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from .db import SessionLocal, engine
from .models import AuditLog, InventoryItem, Medicine, Pharmacist, Pharmacy, StockUpdate, User, now
from .security import hasher

SEED_FILE = Path(os.environ.get("SEED_FILE") or Path(__file__).resolve().parents[2] / "shared" / "seed.json")


def seed(db: Session) -> bool:
    if db.scalar(select(Pharmacy.id).limit(1)) or db.scalar(select(User.id).limit(1)):
        return False
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    today, t = date.today(), now()
    for p in data["pharmacies"]:
        p["licence_valid_until"] = today + timedelta(days=p.pop("licence_in_days"))
        p["last_inventory_update"] = t - timedelta(days=p.pop("updated_days_ago"))
        db.add(Pharmacy(**p))
    db.add_all(Medicine(**m) for m in data["medicines"])
    db.flush()
    db.add_all(Pharmacist(**p) for p in data["pharmacists"])
    for i in data["inventory"]:
        i["expiry_date"] = today + timedelta(days=i.pop("expires_in_days"))
        db.add(InventoryItem(**i))
    password = hasher.hash(data["demo_password"])
    db.add_all(User(**u, password_hash=password, saved=[]) for u in data["users"])
    for w in data["weekly"]:
        when = t - timedelta(days=w["days_ago"])
        db.add(StockUpdate(pharmacy_id=w["pharmacy_id"], author="Demo data", note="", changes=[], total_units=w["total_units"], created_at=when))
        db.add(AuditLog(pharmacy_id=w["pharmacy_id"], actor="Demo data", role="system", action="counted", entity="inventory",
                        detail=f"Weekly count, {w['total_units']} units on the shelf", created_at=when))
    db.flush()
    if engine.dialect.name == "postgresql":  # explicit ids leave the sequences behind
        for table in ("pharmacies", "medicines", "pharmacists", "inventory", "users"):
            db.execute(text(f"SELECT setval(pg_get_serial_sequence('{table}', 'id'), (SELECT max(id) FROM {table}))"))
    db.commit()
    return True


if __name__ == "__main__":
    with SessionLocal() as session:
        print("Demo data loaded" if seed(session) else "Database already has data, nothing changed")
