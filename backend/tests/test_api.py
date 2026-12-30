from datetime import date, timedelta

import pytest

FUTURE = str(date.today() + timedelta(days=300))
PHARMACY = dict(name="Test Pharmacy", city="Noida", address="1 Sample Road", phone="+91 00000 00999", email="t@x.example",
                hours="9 to 9", licence_no="DEMO-DL-T-1", licence_holder="Some One", licence_valid_until=FUTURE)
MEDICINE = dict(name="Testol 10", generic_name="Testol", manufacturer="Demo Labs", composition="Testol 10 mg", category="Heart", form="Tablet", mrp=12.5)


def test_public_pages_hide_internal_fields(client):
    assert len(client.get("public/pharmacies").json()) == 5
    p = client.get("public/pharmacies/citycare-medical-store").json()
    assert p["licence_no"].startswith("DEMO-") and p["stock"] and p["pharmacists"]
    assert not {"batch_no", "reorder_level"} & set(p["stock"][0])
    assert len(client.get("public/medicines").json()) >= 30
    assert client.get("public/pharmacies/nope").status_code == 404


def test_login_errors_and_rate_limit(client):
    bad = {"email": "admin@mediconnect.example", "password": "wrong"}
    assert [client.post("auth/login", json=bad).status_code for _ in range(9)] == [401] * 8 + [429]
    assert client.get("auth/me").status_code == 401
    assert client.get("auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401


def test_register_only_makes_customers(client):
    r = client.post("auth/register", json=dict(name="New Person", email="New@X.example", password="long-enough-1", role="super_admin", pharmacy_id=1))
    assert r.status_code == 201 and r.json()["user"]["role"] == "customer" and r.json()["user"]["email"] == "new@x.example"
    assert "password_hash" not in r.text
    assert client.post("auth/register", json=dict(name="New Person", email="new@x.example", password="long-enough-1")).status_code == 409
    assert client.post("auth/register", json=dict(name="New Person", email="b@x.example", password="short")).status_code == 422


@pytest.mark.parametrize("path", ["pharmacies", "pharmacists", "medicines", "inventory", "stock-updates", "overview", "alerts", "audit", "users", "messages"])
def test_customers_and_visitors_are_kept_out(client, as_user, path):
    assert client.get(path).status_code == 401
    assert client.get(path, **as_user("customer")).status_code == 403


def test_a_pharmacy_cannot_reach_another(client, as_user):
    owner, other = as_user("owner"), as_user("owner.healthplus")
    for path in ("inventory", "pharmacists", "stock-updates", "audit", "users", "alerts"):
        assert {r["pharmacy_id"] for r in client.get(path, **owner).json()} <= {1}
    theirs = client.get("inventory", **other).json()[0]
    assert theirs["pharmacy_id"] == 2
    assert client.patch(f"inventory/{theirs['id']}", json={"quantity": 1}, **owner).status_code == 404
    assert client.delete(f"inventory/{theirs['id']}", **owner).status_code == 404
    assert client.post("stock-updates", json={"pharmacy_id": 2, "lines": [{"inventory_id": theirs["id"], "quantity": 1}]}, **owner).status_code == 404
    # A line from pharmacy 2 smuggled into a count for pharmacy 1
    assert client.post("stock-updates", json={"pharmacy_id": 1, "lines": [{"inventory_id": theirs["id"], "quantity": 1}]}, **owner).status_code == 400
    mine = client.get("pharmacists", **owner).json()[0]
    assert client.put(f"pharmacists/{mine['id']}", json={**mine, "pharmacy_id": 2}, **owner).status_code == 404
    assert client.put("pharmacies/2", json=PHARMACY, **owner).status_code == 404
    assert client.patch("users/6", json={"active": False}, **owner).status_code == 404


def test_role_limits(client, as_user):
    staff, owner = as_user("staff"), as_user("owner")
    item = client.get("inventory", **staff).json()[0]
    assert client.patch(f"inventory/{item['id']}", json={"quantity": 77}, **staff).json()["quantity"] == 77
    assert client.patch(f"inventory/{item['id']}", json={"reorder_level": 1}, **staff).status_code == 403
    assert client.delete(f"inventory/{item['id']}", **staff).status_code == 403
    assert client.get("audit", **staff).status_code == 403
    assert client.post("medicines", json=MEDICINE, **owner).status_code == 403
    assert client.post("pharmacies", json=PHARMACY, **owner).status_code == 403
    assert client.get("messages", **owner).status_code == 403
    person = dict(name="Some One", email="s@x.example", password="long-enough-1", pharmacy_id=1)
    assert client.post("users", json={**person, "role": "super_admin"}, **owner).status_code == 403
    assert client.post("users", json={**person, "role": "staff", "pharmacy_id": 2}, **owner).status_code == 404
    assert client.post("users", json={**person, "role": "staff"}, **owner).status_code == 201


def test_owner_edits_profile_but_not_licence(client, as_user):
    owner = as_user("owner")
    p = client.get("pharmacies", **owner).json()[0]
    r = client.put("pharmacies/1", json={**p, "name": "CityCare Renamed"}, **owner)
    assert r.status_code == 200 and r.json()["slug"] == p["slug"]
    assert client.put("pharmacies/1", json={**p, "licence_no": "DEMO-DL-OTHER"}, **owner).status_code == 403


def test_admin_crud(client, as_user):
    admin = as_user("admin")
    p = client.post("pharmacies", json=PHARMACY, **admin)
    assert p.status_code == 201 and p.json()["slug"] == "test-pharmacy"
    assert client.post("pharmacies", json=PHARMACY, **admin).status_code == 409
    assert client.post("pharmacies", json={**PHARMACY, "licence_no": "20B/1234"}, **admin).status_code == 422
    m = client.post("medicines", json=MEDICINE, **admin).json()
    assert client.post("medicines", json=MEDICINE, **admin).status_code == 409
    assert client.post("medicines", json={**MEDICINE, "name": "X2", "mrp": -1}, **admin).status_code == 422
    line = dict(pharmacy_id=p.json()["id"], medicine_id=m["id"], batch_no="DEMO-B1", quantity=5, reorder_level=10, expiry_date=FUTURE)
    i = client.post("inventory", json=line, **admin)
    assert i.status_code == 201 and i.json()["status"] == "low"
    assert client.post("inventory", json=line, **admin).status_code == 409
    assert client.delete(f"medicines/{m['id']}", **admin).status_code == 409
    person = dict(pharmacy_id=p.json()["id"], name="Demo Person", registration_no="DEMO-RPH-9", qualification="B.Pharm", shift="Morning", is_lead=True)
    assert client.post("pharmacists", json=person, **admin).status_code == 201
    second = client.post("pharmacists", json={**person, "registration_no": "DEMO-RPH-10"}, **admin).json()
    leads = [x["id"] for x in client.get("pharmacists", **admin).json() if x["pharmacy_id"] == p.json()["id"] and x["is_lead"]]
    assert leads == [second["id"]]
    assert client.delete(f"pharmacies/{p.json()['id']}", **admin).status_code == 204
    assert client.delete(f"medicines/{m['id']}", **admin).status_code == 204
    assert client.get("audit", **admin).json()[0]["action"] == "deleted"


def test_deleting_a_pharmacy_locks_out_its_team(client, as_user):
    owner = as_user("owner")
    assert client.delete("pharmacies/1", **as_user("admin")).status_code == 204
    assert client.get("inventory", **owner).status_code == 401


def test_weekly_count(client, as_user):
    staff = as_user("staff")
    items = client.get("inventory", **staff).json()
    lines = [{"inventory_id": i["id"], "quantity": i["quantity"]} for i in items]
    lines[0]["quantity"] += 10
    r = client.post("stock-updates", json={"pharmacy_id": 1, "note": "Friday", "lines": lines}, **staff).json()
    assert len(r["changes"]) == 1 and r["total_units"] == sum(i["quantity"] for i in items) + 10
    o = client.get("overview", **staff).json()
    assert o["units"] == r["total_units"] == o["weekly"][-1]["units"] and len(o["weekly"]) >= 7
    assert client.post("stock-updates", json={"pharmacy_id": 1, "lines": [{"inventory_id": items[0]["id"], "quantity": -1}]}, **staff).status_code == 422


def test_password_change_ends_other_sessions(client, as_user):
    old = as_user("customer")
    r = client.post("auth/password", json={"current": "demo-pass-2468", "new": "another-pass-1"}, **old)
    assert r.status_code == 200
    assert client.get("auth/me", **old).status_code == 401
    assert client.get("auth/me", headers={"Authorization": f"Bearer {r.json()['access_token']}"}).status_code == 200


def test_switching_off_an_account(client, as_user):
    staff, owner = as_user("staff"), as_user("owner")
    assert client.patch("users/4", json={"active": False}, **owner).status_code == 200
    assert client.get("auth/me", **staff).status_code == 401
    assert client.patch("users/2", json={"active": False}, **owner).status_code == 403


def test_messages_and_saved(client, as_user):
    assert client.post("public/messages", json=dict(name="A Person", email="a@x.example", topic="Support", body="Hello there, a question")).status_code == 201
    admin = as_user("admin")
    m = client.get("messages", **admin).json()[0]
    assert client.patch(f"messages/{m['id']}", json={"resolved": True}, **admin).json()["resolved"]
    customer = as_user("customer")
    assert client.put("account/saved/3", **customer).json()["saved"] == [3]
    assert client.put("account/saved/99", **customer).status_code == 404
    assert client.delete("account/saved/3", **customer).json()["saved"] == []
