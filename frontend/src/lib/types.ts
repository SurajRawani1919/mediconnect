export type Role = "super_admin" | "owner" | "pharmacist" | "staff" | "customer";
export type Status = "in" | "low" | "out" | "expired";

export interface User { id: number; name: string; email: string; role: Role; pharmacy_id: number | null; active: boolean; saved: number[] }
export interface Pharmacist { id: number; pharmacy_id: number; name: string; registration_no: string; qualification: string; shift: string; is_lead: boolean }
export interface Pharmacy {
  id: number; slug: string; name: string; city: string; address: string; phone: string; email: string; hours: string; about: string;
  licence_no: string; licence_holder: string; licence_valid_until: string; last_inventory_update: string | null; pharmacists: Pharmacist[];
}
export interface Medicine {
  id: number; name: string; generic_name: string; manufacturer: string; composition: string; category: string; form: string; mrp: number; prescription_required: boolean;
}
export interface Availability { pharmacy_id: number; quantity: number; expiry_date: string; status: Status }
export interface PublicMedicine extends Medicine { availability: Availability[] }
export interface PublicStock extends Medicine { quantity: number; expiry_date: string; status: Status }
export interface PharmacyProfile extends Pharmacy { stock: PublicStock[] }
export interface InventoryItem { id: number; pharmacy_id: number; medicine_id: number; batch_no: string; quantity: number; reorder_level: number; expiry_date: string; status: Status }
export interface StockUpdate { id: number; pharmacy_id: number; author: string; note: string; changes: { medicine: string; before: number; after: number }[]; total_units: number; created_at: string }
export interface AuditEntry { id: number; pharmacy_id: number | null; actor: string; role: string; action: string; entity: string; detail: string; created_at: string }
export interface Message { id: number; name: string; email: string; topic: string; body: string; resolved: boolean; created_at: string }
export interface Alert { key: string; kind: "count" | "licence" | "expired" | "out" | "expiring" | "low"; pharmacy_id: number; title: string; detail: string }
export interface Overview {
  lines: number; units: number; value: number; statuses: Record<Status, number>;
  by_pharmacy: ({ id: number; name: string; last_update: string | null; due: boolean; units: number } & Record<Status, number>)[];
  weekly: { date: string; units: number }[];
  by_category: { category: string; units: number }[];
}
export interface Session { access_token: string; user: User }
