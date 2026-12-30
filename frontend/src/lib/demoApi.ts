/**
 * The API, inside the visitor's browser. It answers the same paths with the same rules as
 * backend/app, so the public demo works without a server. Data lives in localStorage and
 * never leaves the device. It is a stand-in: only the FastAPI backend enforces anything.
 */
import seed from "../../../shared/seed.json";
import { ApiError, type Method } from "./api";
import type { Alert, AuditEntry, InventoryItem, Medicine, Message, Overview, Pharmacist, Pharmacy, Role, Status, StockUpdate, User } from "./types";

type StoredPharmacy = Omit<Pharmacy, "pharmacists">;
type StoredItem = Omit<InventoryItem, "status">;
type StoredUser = User & { hash: string | null; version: number };
interface Db {
  pharmacies: StoredPharmacy[]; pharmacists: Pharmacist[]; medicines: Medicine[]; inventory: StoredItem[];
  users: StoredUser[]; updates: StockUpdate[]; audit: AuditEntry[]; messages: Message[]; next: number;
}
type Body = Record<string, unknown>;

const KEY = "mediconnect.demo.v1";
const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
const isoDay = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const daysUntil = (day: string) => Math.round((Date.parse(day) - Date.parse(isoDay(Date.now()))) / DAY);
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();

function fresh(): Db {
  let next = 1000;
  return {
    pharmacies: seed.pharmacies.map(({ licence_in_days, updated_days_ago, ...p }) => ({
      ...p, licence_valid_until: isoDay(Date.now() + licence_in_days * DAY), last_inventory_update: ago(updated_days_ago) })),
    pharmacists: structuredClone(seed.pharmacists),
    medicines: structuredClone(seed.medicines),
    inventory: seed.inventory.map(({ expires_in_days, ...i }) => ({ ...i, expiry_date: isoDay(Date.now() + expires_in_days * DAY) })),
    users: seed.users.map((u) => ({ ...u, role: u.role as Role, active: true, saved: [], hash: null, version: 0 })),
    updates: seed.weekly.map((w) => ({ id: next++, pharmacy_id: w.pharmacy_id, author: "Demo data", note: "", changes: [], total_units: w.total_units, created_at: ago(w.days_ago) })),
    audit: seed.weekly.map((w) => ({ id: next++, pharmacy_id: w.pharmacy_id, actor: "Demo data", role: "system", action: "counted", entity: "inventory",
      detail: `Weekly count, ${w.total_units} units on the shelf`, created_at: ago(w.days_ago) })),
    messages: [],
    next,
  };
}

function load(): Db {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Db;
  } catch { /* unreadable storage: start again */ }
  const db = fresh();
  store(db);
  return db;
}
function store(db: Db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { throw new ApiError(507, "This browser is not letting the demo save changes"); }
}
export function resetDemo() { localStorage.removeItem(KEY); }

const fail = (status: number, message: string): never => { throw new ApiError(status, message); };

async function hash(password: string, salt = crypto.getRandomValues(new Uint8Array(16))): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: 210_000 }, key, 256);
  const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex(salt)}:${hex(new Uint8Array(bits))}`;
}
async function matches(user: StoredUser, password: string) {
  if (!user.hash) return password === seed.demo_password; // the seeded accounts share one published password
  const salt = Uint8Array.from(user.hash.split(":")[0].match(/../g)!, (h) => parseInt(h, 16));
  return (await hash(password, salt)) === user.hash;
}

/* Validation, mirroring backend/app/schemas.py */
type Rule = (v: unknown) => string | null;
const text = (max: number, min = 2): Rule => (v) =>
  typeof v !== "string" || v.trim().length < min ? `Enter at least ${min} characters` : v.trim().length > max ? `Keep this under ${max} characters` : null;
const pattern = (re: RegExp, message: string): Rule => (v) => (typeof v === "string" && re.test(v.trim()) ? null : message);
const whole: Rule = (v) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 100_000 ? null : "Enter a whole number, 0 or more");
const day: Rule = (v) => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? null : "Choose a date");
const email = pattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter an email address");
const password: Rule = (v) => (typeof v === "string" && v.length >= 10 && v.length <= 128 ? null : "Use at least 10 characters");
const flag: Rule = (v) => (typeof v === "boolean" ? null : "Choose yes or no");
const id: Rule = (v) => (Number.isInteger(v) ? null : "Choose one");
const price: Rule = (v) => (typeof v === "number" && v > 0 && v <= 1_000_000 ? null : "Enter a price above 0");

const PHARMACY = {
  name: text(120), city: text(60), address: text(240, 5), phone: text(30, 5), email, hours: text(80), about: text(400, 0),
  licence_no: pattern(/^DEMO-DL-[A-Z0-9-]+$/i, "Start with DEMO-DL-"), licence_holder: text(120), licence_valid_until: day,
};
const PHARMACIST = { pharmacy_id: id, name: text(120), registration_no: pattern(/^DEMO-RPH-[A-Z0-9-]+$/i, "Start with DEMO-RPH-"), qualification: text(60), shift: text(40), is_lead: flag };
const MEDICINE = { name: text(120), generic_name: text(120), manufacturer: text(120), composition: text(240), category: text(60), form: text(80), mrp: price, prescription_required: flag };
const ITEM = { batch_no: text(40), quantity: whole, reorder_level: whole, expiry_date: day };

/** Returns only the known fields, trimmed. */
function clean<T>(body: Body, rules: Record<string, Rule>, partial = false): T {
  const out: Body = {}, errors: Record<string, string> = {};
  for (const [key, rule] of Object.entries(rules)) {
    if (partial && body[key] === undefined) continue;
    const problem = rule(body[key]);
    if (problem) errors[key] = problem;
    const v = body[key];
    out[key] = typeof v !== "string" ? v : key === "email" ? v.trim().toLowerCase() : /_no$/.test(key) && key !== "batch_no" ? v.trim().toUpperCase() : v.trim();
  }
  if (Object.keys(errors).length) throw new ApiError(422, "Check the highlighted fields", errors);
  return out as T;
}

const statusOf = (i: StoredItem): Status => (daysUntil(i.expiry_date) < 0 ? "expired" : i.quantity === 0 ? "out" : i.quantity <= i.reorder_level ? "low" : "in");
const countDue = (p: StoredPharmacy) => !p.last_inventory_update || Date.parse(p.last_inventory_update) < Date.now() - 7 * DAY;
const publicUser = ({ hash: _h, version: _v, ...u }: StoredUser): User => u;
const session = (u: StoredUser) => ({ access_token: `demo.${u.id}.${u.version}`, user: publicUser(u) });
const TEAM: Role[] = ["super_admin", "owner", "pharmacist", "staff"];

export async function handle(method: Method, path: string, input: unknown, bearer: string | null): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 90));
  const db = load();
  const body = (input ?? {}) as Body;
  const [area, ref, extra] = path.split("/").filter(Boolean);
  const route = `${method} ${area}`;

  const caller = () => {
    const [, uid, version] = bearer?.split(".") ?? [];
    return db.users.find((u) => String(u.id) === uid && String(u.version) === version && u.active);
  };
  const me = (...roles: Role[]): StoredUser => {
    const u = caller() ?? fail(401, "Please sign in again");
    if (roles.length && !roles.includes(u.role)) fail(403, "Your role cannot do this");
    return u;
  };
  const mine = (u: User, pharmacyId: number) => { if (u.role !== "super_admin" && u.pharmacy_id !== pharmacyId) fail(404, "Not found"); };
  const scope = <T,>(u: User, rows: T[], key: (row: T) => number | null) => (u.role === "super_admin" ? rows : rows.filter((r) => key(r) === u.pharmacy_id));
  const find = <T extends { id: number }>(rows: T[], wanted: unknown): T => rows.find((r) => r.id === Number(wanted)) ?? fail(404, "Not found");
  const log = (u: User, action: string, entity: string, detail: string, pharmacy_id: number | null = null) =>
    db.audit.push({ id: db.next++, pharmacy_id, actor: u.name, role: u.role, action, entity, detail, created_at: new Date().toISOString() });
  const save = <T,>(result: T): T => { store(db); return result; };
  const touch = (pharmacyId: number) => { find(db.pharmacies, pharmacyId).last_inventory_update = new Date().toISOString(); };
  const withPeople = (p: StoredPharmacy): Pharmacy => ({ ...p, pharmacists: db.pharmacists.filter((x) => x.pharmacy_id === p.id) });
  const itemOut = (i: StoredItem): InventoryItem => ({ ...i, status: statusOf(i) });
  const medicine = (i: StoredItem) => find(db.medicines, i.medicine_id);
  const oneLead = (x: Pharmacist) => { if (x.is_lead) db.pharmacists.forEach((o) => { if (o.pharmacy_id === x.pharmacy_id && o.id !== x.id) o.is_lead = false; }); };

  if (area === "public") {
    if (method === "POST" && ref === "messages") {
      const m = clean<Pick<Message, "name" | "email" | "topic" | "body">>(body, { name: text(120), email, topic: text(60), body: text(2000, 10) });
      db.messages.push({ ...m, id: db.next++, resolved: false, created_at: new Date().toISOString() });
      return save({ ok: true });
    }
    if (ref === "medicines") {
      return [...db.medicines].sort((a, b) => a.name.localeCompare(b.name)).map((m) => ({ ...m, availability: db.inventory.filter((i) => i.medicine_id === m.id)
        .map((i) => ({ pharmacy_id: i.pharmacy_id, quantity: i.quantity, expiry_date: i.expiry_date, status: statusOf(i) })) }));
    }
    if (ref === "pharmacies" && !extra) return db.pharmacies.map(withPeople);
    if (ref === "pharmacies") {
      const p = db.pharmacies.find((x) => x.slug === extra) ?? fail(404, "Not found");
      return { ...withPeople(p), stock: db.inventory.filter((i) => i.pharmacy_id === p.id)
        .map((i) => ({ ...medicine(i), quantity: i.quantity, expiry_date: i.expiry_date, status: statusOf(i) })).sort((a, b) => a.name.localeCompare(b.name)) };
    }
  }

  if (area === "auth") {
    if (ref === "login") {
      const u = db.users.find((x) => x.email === String(body.email).trim().toLowerCase());
      if (!u || !u.active || !(await matches(u, String(body.password)))) return fail(401, "That email and password do not match");
      return session(u);
    }
    if (ref === "register") {
      const n = clean<{ name: string; email: string; password: string }>(body, { name: text(120), email, password });
      if (db.users.some((u) => u.email === n.email)) fail(409, "An account with this email already exists");
      const u: StoredUser = { id: db.next++, name: n.name, email: n.email, role: "customer", pharmacy_id: null, active: true, saved: [], hash: await hash(n.password), version: 0 };
      db.users.push(u);
      return save(session(u));
    }
    const u = me();
    if (ref === "me") {
      if (method === "PATCH") { u.name = clean<{ name: string }>(body, { name: text(120) }).name; store(db); }
      return publicUser(u);
    }
    if (ref === "password") {
      if (!(await matches(u, String(body.current)))) fail(400, "Your current password is not right");
      u.hash = await hash(clean<{ new: string }>(body, { new: password }).new);
      u.version += 1;
      log(u, "updated", "password", "Changed their password", u.pharmacy_id);
      return save(session(u));
    }
  }

  if (area === "account") {
    const u = me(), pid = Number(extra);
    if (method === "PUT") find(db.pharmacies, pid);
    u.saved = method === "PUT" ? [...new Set([...u.saved, pid])].sort((a, b) => a - b) : u.saved.filter((x) => x !== pid);
    return save(publicUser(u));
  }

  switch (route) {
    case "GET pharmacies": return scope(me(...TEAM), db.pharmacies, (p) => p.id).map(withPeople);
    case "POST pharmacies": {
      const u = me("super_admin"), data = clean<Omit<StoredPharmacy, "id" | "slug" | "last_inventory_update">>(body, PHARMACY);
      if (db.pharmacies.some((p) => p.licence_no === data.licence_no)) fail(409, "That demo licence number is already used");
      const base = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "pharmacy";
      let slug = base;
      for (let n = 2; db.pharmacies.some((p) => p.slug === slug); n++) slug = `${base}-${n}`;
      const p: StoredPharmacy = { id: db.next++, slug, last_inventory_update: null, ...data };
      db.pharmacies.push(p);
      log(u, "created", "pharmacy", p.name, p.id);
      return save(withPeople(p));
    }
    case "PUT pharmacies": {
      const u = me("super_admin", "owner");
      mine(u, Number(ref));
      const p = find(db.pharmacies, ref), data = clean<StoredPharmacy>(body, PHARMACY);
      if (u.role !== "super_admin" && (["licence_no", "licence_holder", "licence_valid_until"] as const).some((f) => data[f] !== p[f])) fail(403, "Only a super admin can change licence details");
      if (db.pharmacies.some((o) => o.id !== p.id && o.licence_no === data.licence_no)) fail(409, "That demo licence number is already used");
      Object.assign(p, data);
      log(u, "updated", "pharmacy", p.name, p.id);
      return save(withPeople(p));
    }
    case "DELETE pharmacies": {
      const u = me("super_admin"), p = find(db.pharmacies, ref);
      db.users.forEach((x) => { if (x.pharmacy_id === p.id) { x.active = false; x.pharmacy_id = null; } });
      db.pharmacies = db.pharmacies.filter((x) => x !== p);
      db.pharmacists = db.pharmacists.filter((x) => x.pharmacy_id !== p.id);
      db.inventory = db.inventory.filter((x) => x.pharmacy_id !== p.id);
      db.updates = db.updates.filter((x) => x.pharmacy_id !== p.id);
      log(u, "deleted", "pharmacy", p.name, p.id);
      return save(null);
    }

    case "GET pharmacists": return scope(me(...TEAM), db.pharmacists, (p) => p.pharmacy_id);
    case "POST pharmacists":
    case "PUT pharmacists": {
      const u = me("super_admin", "owner"), existing = method === "PUT" ? find(db.pharmacists, ref) : null;
      if (existing) mine(u, existing.pharmacy_id);
      const data = clean<Omit<Pharmacist, "id">>(body, PHARMACIST);
      mine(u, data.pharmacy_id);
      find(db.pharmacies, data.pharmacy_id);
      if (db.pharmacists.some((x) => x !== existing && x.registration_no === data.registration_no)) fail(409, "That demo registration number is already used");
      const person: Pharmacist = existing ? Object.assign(existing, data) : { id: db.next++, ...data };
      if (!existing) db.pharmacists.push(person);
      oneLead(person);
      log(u, existing ? "updated" : "created", "pharmacist", person.name, person.pharmacy_id);
      return save(person);
    }
    case "DELETE pharmacists": {
      const u = me("super_admin", "owner"), x = find(db.pharmacists, ref);
      mine(u, x.pharmacy_id);
      db.pharmacists = db.pharmacists.filter((o) => o !== x);
      log(u, "deleted", "pharmacist", x.name, x.pharmacy_id);
      return save(null);
    }

    case "GET medicines": me(...TEAM); return [...db.medicines].sort((a, b) => a.name.localeCompare(b.name));
    case "POST medicines":
    case "PUT medicines": {
      const u = me("super_admin"), existing = method === "PUT" ? find(db.medicines, ref) : null;
      const data = clean<Omit<Medicine, "id">>(body, MEDICINE);
      if (db.medicines.some((m) => m !== existing && m.name === data.name)) fail(409, "A medicine with this name already exists");
      const m: Medicine = existing ? Object.assign(existing, data) : { id: db.next++, ...data };
      if (!existing) db.medicines.push(m);
      log(u, existing ? "updated" : "created", "medicine", m.name);
      return save(m);
    }
    case "DELETE medicines": {
      const u = me("super_admin"), m = find(db.medicines, ref);
      if (db.inventory.some((i) => i.medicine_id === m.id)) fail(409, "Pharmacies still stock this medicine. Remove it from their inventory first");
      db.medicines = db.medicines.filter((x) => x !== m);
      log(u, "deleted", "medicine", m.name);
      return save(null);
    }

    case "GET inventory": return scope(me(...TEAM), db.inventory, (i) => i.pharmacy_id).map(itemOut);
    case "POST inventory": {
      const u = me("super_admin", "owner", "pharmacist");
      const data = clean<Omit<StoredItem, "id">>(body, { pharmacy_id: id, medicine_id: id, ...ITEM });
      mine(u, data.pharmacy_id);
      find(db.pharmacies, data.pharmacy_id);
      const m = find(db.medicines, data.medicine_id);
      if (db.inventory.some((i) => i.pharmacy_id === data.pharmacy_id && i.medicine_id === data.medicine_id)) fail(409, "This pharmacy already stocks that medicine");
      const item = { id: db.next++, ...data };
      db.inventory.push(item);
      touch(item.pharmacy_id);
      log(u, "created", "inventory", `${m.name}, ${item.quantity} units`, item.pharmacy_id);
      return save(itemOut(item));
    }
    case "PATCH inventory": {
      const u = me(...TEAM), item = find(db.inventory, ref);
      mine(u, item.pharmacy_id);
      const data = clean<Partial<StoredItem>>(body, ITEM, true), before = item.quantity;
      if (u.role === "staff" && Object.keys(data).some((k) => k !== "quantity")) fail(403, "Staff can only change the quantity");
      Object.assign(item, data);
      touch(item.pharmacy_id);
      log(u, "updated", "inventory", medicine(item).name + (before !== item.quantity ? `, ${before} to ${item.quantity} units` : ""), item.pharmacy_id);
      return save(itemOut(item));
    }
    case "DELETE inventory": {
      const u = me("super_admin", "owner", "pharmacist"), item = find(db.inventory, ref);
      mine(u, item.pharmacy_id);
      log(u, "deleted", "inventory", medicine(item).name, item.pharmacy_id);
      db.inventory = db.inventory.filter((i) => i !== item);
      return save(null);
    }

    case "GET stock-updates": return scope(me(...TEAM), db.updates, (x) => x.pharmacy_id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100);
    case "POST stock-updates": {
      const u = me(...TEAM), pid = Number(body.pharmacy_id), lines = (body.lines ?? []) as { inventory_id: number; quantity: number }[];
      mine(u, pid);
      find(db.pharmacies, pid);
      if (!lines.length || lines.some((l) => whole(l.quantity))) fail(422, "Enter a whole number, 0 or more, on every line");
      const changes: StockUpdate["changes"] = [];
      const pairs = lines.map((l) => [db.inventory.find((i) => i.id === l.inventory_id && i.pharmacy_id === pid) ?? fail(400, "Some lines no longer exist. Reload and count again"), l.quantity] as const);
      for (const [item, quantity] of pairs) {
        if (item.quantity !== quantity) changes.push({ medicine: medicine(item).name, before: item.quantity, after: quantity });
        item.quantity = quantity;
      }
      touch(pid);
      const total = db.inventory.filter((i) => i.pharmacy_id === pid).reduce((n, i) => n + i.quantity, 0);
      const record: StockUpdate = { id: db.next++, pharmacy_id: pid, author: u.name, note: clean<{ note: string }>({ note: body.note ?? "" }, { note: text(300, 0) }).note, changes, total_units: total, created_at: new Date().toISOString() };
      db.updates.push(record);
      log(u, "counted", "inventory", `Weekly count, ${lines.length} lines checked, ${changes.length} changed`, pid);
      return save(record);
    }

    case "GET overview": return overview(db, me(...TEAM));
    case "GET alerts": return alerts(db, me(...TEAM));
    case "GET audit": return scope(me("super_admin", "owner"), db.audit, (a) => a.pharmacy_id).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id).slice(0, 500);

    case "GET users": return scope(me("super_admin", "owner"), db.users, (x) => x.pharmacy_id).map(publicUser);
    case "POST users": {
      const u = me("super_admin", "owner"), n = clean<{ name: string; email: string; password: string }>(body, { name: text(120), email, password });
      const role = body.role as Role, attached = ["owner", "pharmacist", "staff"].includes(role);
      if (u.role === "owner" && role !== "pharmacist" && role !== "staff") fail(403, "Owners can add pharmacists and staff");
      if (attached && !body.pharmacy_id) fail(400, "Choose a pharmacy for this role");
      if (attached) { mine(u, Number(body.pharmacy_id)); find(db.pharmacies, body.pharmacy_id); }
      if (db.users.some((x) => x.email === n.email)) fail(409, "An account with this email already exists");
      const person: StoredUser = { id: db.next++, name: n.name, email: n.email, role, pharmacy_id: attached ? Number(body.pharmacy_id) : null, active: true, saved: [], hash: await hash(n.password), version: 0 };
      db.users.push(person);
      log(u, "created", "account", `${person.name}, ${role.replace("_", " ")}`, person.pharmacy_id);
      return save(publicUser(person));
    }
    case "PATCH users": {
      const u = me("super_admin", "owner"), x = find(db.users, ref);
      if (u.role !== "super_admin") { mine(u, x.pharmacy_id ?? 0); if (x.role !== "pharmacist" && x.role !== "staff") fail(403, "Owners can manage pharmacists and staff"); }
      if (x === u) fail(400, "You cannot switch off your own account");
      if (body.active && ["owner", "pharmacist", "staff"].includes(x.role) && x.pharmacy_id === null) fail(400, "This account's pharmacy was removed");
      x.active = Boolean(body.active);
      x.version += 1;
      log(u, "updated", "account", `${x.name} switched ${x.active ? "on" : "off"}`, x.pharmacy_id);
      return save(publicUser(x));
    }

    case "GET messages": me("super_admin"); return [...db.messages].sort((a, b) => b.created_at.localeCompare(a.created_at));
    case "PATCH messages": { me("super_admin"); const m = find(db.messages, ref); m.resolved = Boolean(body.resolved); return save(m); }
  }
  return fail(404, "Not found");
}

/* Mirrors backend/app/services.py */
function inScope(db: Db, u: User) {
  const all = u.role === "super_admin";
  return { pharmacies: db.pharmacies.filter((p) => all || p.id === u.pharmacy_id), items: db.inventory.filter((i) => all || i.pharmacy_id === u.pharmacy_id) };
}

function alerts(db: Db, u: User): Alert[] {
  const { pharmacies, items } = inScope(db, u), out: Alert[] = [];
  for (const p of pharmacies) {
    if (countDue(p)) out.push({ key: `count-${p.id}`, kind: "count", pharmacy_id: p.id, title: "Weekly count is due", detail: p.name });
    const left = daysUntil(p.licence_valid_until);
    if (left <= 60) out.push({ key: `licence-${p.id}`, kind: "licence", pharmacy_id: p.id, title: left < 0 ? "Demo licence has lapsed" : `Demo licence ends in ${left} days`, detail: p.name });
  }
  for (const i of items) {
    const name = db.medicines.find((m) => m.id === i.medicine_id)?.name ?? "", left = daysUntil(i.expiry_date), s = statusOf(i);
    const found: [Alert["kind"], string] | null = s === "expired" ? ["expired", `${name} has expired`] : s === "out" ? ["out", `${name} is out of stock`]
      : left <= 60 ? ["expiring", `${name} expires in ${left} days`] : s === "low" ? ["low", `${name} is low, ${i.quantity} left`] : null;
    if (found) out.push({ key: `${found[0]}-${i.id}`, kind: found[0], pharmacy_id: i.pharmacy_id, title: found[1], detail: pharmacies.find((p) => p.id === i.pharmacy_id)?.name ?? "" });
  }
  const order: Alert["kind"][] = ["count", "expired", "out", "licence", "expiring", "low"];
  return out.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

function overview(db: Db, u: User): Overview {
  const { pharmacies, items } = inScope(db, u);
  const statuses = { in: 0, low: 0, out: 0, expired: 0 }, categories = new Map<string, number>();
  const rows = new Map(pharmacies.map((p) => [p.id, { id: p.id, name: p.name, last_update: p.last_inventory_update, due: countDue(p), units: 0, in: 0, low: 0, out: 0, expired: 0 }]));
  let value = 0;
  for (const i of items) {
    const m = db.medicines.find((x) => x.id === i.medicine_id)!, row = rows.get(i.pharmacy_id)!, s = statusOf(i);
    statuses[s]++; row[s]++; row.units += i.quantity; value += i.quantity * m.mrp;
    categories.set(m.category, (categories.get(m.category) ?? 0) + i.quantity);
  }
  const counts = db.updates.filter((c) => rows.has(c.pharmacy_id)).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const weekly: Overview["weekly"] = [];
  for (let w = 7; w >= 0; w--) {
    const end = Date.now() - 7 * w * DAY, latest = new Map<number, number>();
    for (const c of counts) if (Date.parse(c.created_at) <= end) latest.set(c.pharmacy_id, c.total_units);
    if (latest.size) weekly.push({ date: isoDay(end), units: [...latest.values()].reduce((a, b) => a + b, 0) });
  }
  return { lines: items.length, units: items.reduce((n, i) => n + i.quantity, 0), value: Math.round(value * 100) / 100, statuses, by_pharmacy: [...rows.values()], weekly,
    by_category: [...categories].map(([category, units]) => ({ category, units })).sort((a, b) => b.units - a.units) };
}
