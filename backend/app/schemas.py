from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

Role = Literal["super_admin", "owner", "pharmacist", "staff", "customer"]


def text(max_length: int, min_length: int = 2):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


Email = Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=160, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")]
Password = Annotated[str, StringConstraints(min_length=10, max_length=128)]
DemoLicence = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, max_length=40, pattern=r"^(?i:DEMO-DL-[A-Z0-9-]+)$")]
DemoRegistration = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, max_length=40, pattern=r"^(?i:DEMO-RPH-[A-Z0-9-]+)$")]
# SQLite returns naive datetimes; they are always stored as UTC
Utc = Annotated[datetime, AfterValidator(lambda v: v if v.tzinfo else v.replace(tzinfo=timezone.utc))]
Count = Annotated[int, Field(ge=0, le=100_000)]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LoginIn(BaseModel):
    email: Email
    password: str = Field(max_length=128)


class RegisterIn(BaseModel):
    name: text(120)
    email: Email
    password: Password


class PasswordIn(BaseModel):
    current: str = Field(max_length=128)
    new: Password


class NameIn(BaseModel):
    name: text(120)


class UserOut(Out):
    id: int
    name: str
    email: str
    role: Role
    pharmacy_id: int | None
    active: bool
    saved: list[int]


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class TeamIn(RegisterIn):
    role: Role
    pharmacy_id: int | None = None


class ActiveIn(BaseModel):
    active: bool


class PharmacyIn(BaseModel):
    name: text(120)
    city: text(60)
    address: text(240, 5)
    phone: text(30, 5)
    email: Email
    hours: text(80)
    about: text(400, 0) = ""
    licence_no: DemoLicence
    licence_holder: text(120)
    licence_valid_until: date


class PharmacistIn(BaseModel):
    pharmacy_id: int
    name: text(120)
    registration_no: DemoRegistration
    qualification: text(60)
    shift: text(40)
    is_lead: bool = False


class PharmacistOut(Out, PharmacistIn):
    id: int
    registration_no: str


class PharmacyOut(Out):
    id: int
    slug: str
    name: str
    city: str
    address: str
    phone: str
    email: str
    hours: str
    about: str
    licence_no: str
    licence_holder: str
    licence_valid_until: date
    last_inventory_update: Utc | None
    pharmacists: list[PharmacistOut]


class MedicineIn(BaseModel):
    name: text(120)
    generic_name: text(120)
    manufacturer: text(120)
    composition: text(240)
    category: text(60)
    form: text(80)
    mrp: float = Field(gt=0, le=1_000_000)
    prescription_required: bool = False


class MedicineOut(Out, MedicineIn):
    id: int


class InventoryIn(BaseModel):
    pharmacy_id: int
    medicine_id: int
    batch_no: text(40)
    quantity: Count
    reorder_level: Count
    expiry_date: date


class InventoryPatch(BaseModel):
    batch_no: text(40) | None = None
    quantity: Count | None = None
    reorder_level: Count | None = None
    expiry_date: date | None = None


class CountLine(BaseModel):
    inventory_id: int
    quantity: Count


class StockUpdateIn(BaseModel):
    pharmacy_id: int
    note: text(300, 0) = ""
    lines: list[CountLine] = Field(min_length=1, max_length=1000)


class StockUpdateOut(Out):
    id: int
    pharmacy_id: int
    author: str
    note: str
    changes: list[dict]
    total_units: int
    created_at: Utc


class AuditOut(Out):
    id: int
    pharmacy_id: int | None
    actor: str
    role: str
    action: str
    entity: str
    detail: str
    created_at: Utc


class MessageIn(BaseModel):
    name: text(120)
    email: Email
    topic: text(60)
    body: text(2000, 10)


class MessageOut(Out, MessageIn):
    id: int
    resolved: bool
    created_at: Utc


class ResolvedIn(BaseModel):
    resolved: bool
