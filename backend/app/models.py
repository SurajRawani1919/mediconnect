from datetime import date, datetime, timezone
from decimal import Decimal

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc)


class Pharmacy(Base):
    __tablename__ = "pharmacies"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    city: Mapped[str] = mapped_column(String(60), index=True)
    address: Mapped[str] = mapped_column(String(240))
    phone: Mapped[str] = mapped_column(String(30))
    email: Mapped[str] = mapped_column(String(160))
    hours: Mapped[str] = mapped_column(String(80))
    about: Mapped[str] = mapped_column(String(400), default="")
    licence_no: Mapped[str] = mapped_column(String(40), unique=True)
    licence_holder: Mapped[str] = mapped_column(String(120))
    licence_valid_until: Mapped[date] = mapped_column(Date)
    last_inventory_update: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    pharmacists: Mapped[list["Pharmacist"]] = relationship(cascade="all, delete-orphan", order_by="Pharmacist.id")
    inventory: Mapped[list["InventoryItem"]] = relationship(cascade="all, delete-orphan", back_populates="pharmacy")
    stock_updates: Mapped[list["StockUpdate"]] = relationship(cascade="all, delete-orphan")


class Pharmacist(Base):
    __tablename__ = "pharmacists"
    id: Mapped[int] = mapped_column(primary_key=True)
    pharmacy_id: Mapped[int] = mapped_column(ForeignKey("pharmacies.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    registration_no: Mapped[str] = mapped_column(String(40), unique=True)
    qualification: Mapped[str] = mapped_column(String(60))
    shift: Mapped[str] = mapped_column(String(40))
    is_lead: Mapped[bool] = mapped_column(default=False)


class Medicine(Base):
    __tablename__ = "medicines"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    generic_name: Mapped[str] = mapped_column(String(120))
    manufacturer: Mapped[str] = mapped_column(String(120))
    composition: Mapped[str] = mapped_column(String(240))
    category: Mapped[str] = mapped_column(String(60), index=True)
    form: Mapped[str] = mapped_column(String(80))
    mrp: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    prescription_required: Mapped[bool] = mapped_column(default=False)


class InventoryItem(Base):
    __tablename__ = "inventory"
    __table_args__ = (UniqueConstraint("pharmacy_id", "medicine_id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    pharmacy_id: Mapped[int] = mapped_column(ForeignKey("pharmacies.id"), index=True)
    medicine_id: Mapped[int] = mapped_column(ForeignKey("medicines.id"), index=True)
    batch_no: Mapped[str] = mapped_column(String(40))
    quantity: Mapped[int]
    reorder_level: Mapped[int]
    expiry_date: Mapped[date] = mapped_column(Date)
    pharmacy: Mapped[Pharmacy] = relationship(back_populates="inventory")
    medicine: Mapped[Medicine] = relationship()


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160), unique=True)
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20))
    pharmacy_id: Mapped[int | None] = mapped_column(ForeignKey("pharmacies.id"), index=True)
    active: Mapped[bool] = mapped_column(default=True)
    token_version: Mapped[int] = mapped_column(default=0)
    saved: Mapped[list[int]] = mapped_column(JSON, default=list)


class StockUpdate(Base):
    __tablename__ = "stock_updates"
    id: Mapped[int] = mapped_column(primary_key=True)
    pharmacy_id: Mapped[int] = mapped_column(ForeignKey("pharmacies.id"), index=True)
    author: Mapped[str] = mapped_column(String(120))
    note: Mapped[str] = mapped_column(String(300), default="")
    changes: Mapped[list[dict]] = mapped_column(JSON, default=list)
    total_units: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class AuditLog(Base):
    """No foreign keys: entries must outlive the records they describe."""

    __tablename__ = "audit_log"
    id: Mapped[int] = mapped_column(primary_key=True)
    pharmacy_id: Mapped[int | None] = mapped_column(index=True)
    actor: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(20))
    action: Mapped[str] = mapped_column(String(20))
    entity: Mapped[str] = mapped_column(String(30))
    detail: Mapped[str] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)


class Message(Base):
    __tablename__ = "messages"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(160))
    topic: Mapped[str] = mapped_column(String(60))
    body: Mapped[str] = mapped_column(Text)
    resolved: Mapped[bool] = mapped_column(default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
