"""Builds seed.json. Everything here is fictional. Dates are stored as day offsets
so the demo never goes stale. Run: python shared/build_seed.py"""
import json
import random
from pathlib import Path

rnd = random.Random(7)

P = [
    ("citycare-medical-store", "CityCare Medical Store", "Noida", "Shop 4, Demo Arcade, Sample Sector A, Noida", "NOI", "Rohit Malhotra", 210, 1, "8:00 am to 10:00 pm", "A neighbourhood counter with everyday medicines and a pharmacist on both shifts."),
    ("healthplus-pharmacy", "HealthPlus Pharmacy", "Noida", "Unit 12, Example Plaza, Sample Sector B, Noida", "NOI", "Neha Bansal", 402, 3, "9:00 am to 11:00 pm", "Open late, with a wide range of diabetes and heart medicines."),
    ("medlife-medical-hall", "MedLife Medical Hall", "Ghaziabad", "Ground Floor, Specimen Market, Demo Nagar, Ghaziabad", "GZB", "Imran Qureshi", 38, 9, "8:30 am to 9:30 pm", "A family-run hall serving the Demo Nagar market."),
    ("aarogya-pharmacy", "Aarogya Pharmacy", "Noida", "Shop 7, Placeholder Complex, Sample Sector C, Noida", "NOI", "Kavita Joshi", 545, 2, "7:30 am to 9:00 pm", "Opens early, with a focus on long-term prescriptions."),
    ("carepoint-medical-store", "CarePoint Medical Store", "Greater Noida", "Shop 21, Mock High Street, Sample Block D, Greater Noida", "GNO", "Sandeep Bhati", 301, 5, "9:00 am to 10:00 pm", "A high-street store close to the Sample Block D bus stop."),
]
RPH = [
    (0, "Ananya Verma", "B.Pharm", "Morning", True), (0, "Karan Sethi", "D.Pharm", "Evening", False),
    (1, "Vikram Chauhan", "M.Pharm", "Full day", True), (1, "Pooja Nair", "B.Pharm", "Evening", False),
    (2, "Farah Siddiqui", "B.Pharm", "Full day", True),
    (3, "Meera Iyer", "Pharm.D", "Morning", True), (3, "Aditya Rao", "B.Pharm", "Evening", False),
    (4, "Harpreet Gill", "B.Pharm", "Full day", True),
]
M = [  # name, generic, maker, composition, category, form, mrp, rx
    ("Paradexo 500", "Paracetamol", 0, "Paracetamol 500 mg", "Pain relief", "Tablet, strip of 15", 24.5, 0),
    ("Ibuzenta 400", "Ibuprofen", 1, "Ibuprofen 400 mg", "Pain relief", "Tablet, strip of 10", 32, 0),
    ("Dicloverin Gel", "Diclofenac", 2, "Diclofenac diethylamine 1.16% w/w", "Pain relief", "Gel, 30 g tube", 98, 0),
    ("Napromira 250", "Naproxen", 3, "Naproxen 250 mg", "Pain relief", "Tablet, strip of 15", 76, 1),
    ("Amoxanel 500", "Amoxicillin", 0, "Amoxicillin 500 mg", "Antibiotic", "Capsule, strip of 10", 108, 1),
    ("Azivanta 500", "Azithromycin", 1, "Azithromycin 500 mg", "Antibiotic", "Tablet, strip of 3", 119, 1),
    ("Cefinora 200", "Cefixime", 4, "Cefixime 200 mg", "Antibiotic", "Tablet, strip of 10", 142, 1),
    ("Doxywell 100", "Doxycycline", 2, "Doxycycline 100 mg", "Antibiotic", "Capsule, strip of 10", 88, 1),
    ("Cetrivana 10", "Cetirizine", 3, "Cetirizine hydrochloride 10 mg", "Allergy", "Tablet, strip of 10", 21, 0),
    ("Loramist 10", "Loratadine", 0, "Loratadine 10 mg", "Allergy", "Tablet, strip of 10", 46, 0),
    ("Fexorela 120", "Fexofenadine", 4, "Fexofenadine hydrochloride 120 mg", "Allergy", "Tablet, strip of 10", 164, 0),
    ("Metforia 500", "Metformin", 1, "Metformin hydrochloride 500 mg", "Diabetes", "Tablet, strip of 15", 38, 1),
    ("Glimestra 2", "Glimepiride", 2, "Glimepiride 2 mg", "Diabetes", "Tablet, strip of 10", 72, 1),
    ("Sitaglora 100", "Sitagliptin", 0, "Sitagliptin 100 mg", "Diabetes", "Tablet, strip of 10", 215, 1),
    ("Insuvela Glargine", "Insulin glargine", 4, "Insulin glargine 100 IU/ml", "Diabetes", "Cartridge, 3 ml", 540, 1),
    ("Amlodena 5", "Amlodipine", 3, "Amlodipine 5 mg", "Heart", "Tablet, strip of 15", 42, 1),
    ("Atorvexa 10", "Atorvastatin", 1, "Atorvastatin 10 mg", "Heart", "Tablet, strip of 15", 94, 1),
    ("Telmirova 40", "Telmisartan", 2, "Telmisartan 40 mg", "Heart", "Tablet, strip of 15", 112, 1),
    ("Metoprelle 25", "Metoprolol", 0, "Metoprolol succinate 25 mg", "Heart", "Tablet, strip of 15", 86, 1),
    ("Clopivera 75", "Clopidogrel", 4, "Clopidogrel 75 mg", "Heart", "Tablet, strip of 15", 128, 1),
    ("Omeprasia 20", "Omeprazole", 3, "Omeprazole 20 mg", "Digestive", "Capsule, strip of 15", 58, 0),
    ("Pantorelle 40", "Pantoprazole", 1, "Pantoprazole 40 mg", "Digestive", "Tablet, strip of 15", 104, 1),
    ("Rehydra Demo Salts", "Oral rehydration salts", 2, "Sodium chloride, potassium chloride, sodium citrate, dextrose", "Digestive", "Sachet, 21 g", 22, 0),
    ("Domperina 10", "Domperidone", 0, "Domperidone 10 mg", "Digestive", "Tablet, strip of 10", 34, 1),
    ("Calcivora D3", "Calcium with vitamin D3", 4, "Calcium carbonate 500 mg, vitamin D3 250 IU", "Vitamins", "Tablet, strip of 15", 118, 0),
    ("Vitaneo B Complex", "Vitamin B complex", 3, "Vitamins B1, B2, B3, B6 and B12", "Vitamins", "Capsule, strip of 20", 48, 0),
    ("Ferrolise XT", "Ferrous ascorbate", 1, "Ferrous ascorbate 100 mg, folic acid 1.5 mg", "Vitamins", "Tablet, strip of 10", 136, 0),
    ("Salbunova Inhaler", "Salbutamol", 2, "Salbutamol 100 mcg per dose", "Respiratory", "Inhaler, 200 doses", 156, 1),
    ("Budevanta Respules", "Budesonide", 4, "Budesonide 0.5 mg per 2 ml", "Respiratory", "Respule, pack of 5", 118, 1),
    ("Montelora 10", "Montelukast", 0, "Montelukast 10 mg", "Respiratory", "Tablet, strip of 10", 148, 1),
    ("Clotrimela Cream", "Clotrimazole", 3, "Clotrimazole 1% w/w", "Skin and eye", "Cream, 30 g tube", 82, 0),
    ("Lubrivista Drops", "Carboxymethylcellulose", 1, "Carboxymethylcellulose sodium 0.5% w/v", "Skin and eye", "Eye drops, 10 ml", 134, 0),
]
MAKERS = ["Northvale Demo Labs", "Sundara Sample Pharma", "Kestrel Mock Remedies", "Bluepeak Demo Biotech", "Oakhaven Sample Healthcare"]

pharmacies = [dict(id=i + 1, slug=s, name=n, city=c, address=a, phone=f"+91 00000 0010{i + 1}", email=f"{s.split('-')[0]}@mediconnect.example",
                   hours=h, about=ab, licence_no=f"DEMO-DL-{code}-{1001 + i}", licence_holder=hold, licence_in_days=lic, updated_days_ago=u)
              for i, (s, n, c, a, code, hold, lic, u, h, ab) in enumerate(P)]
pharmacists = [dict(id=i + 1, pharmacy_id=p + 1, name=n, registration_no=f"DEMO-RPH-{2001 + i}", qualification=q, shift=s, is_lead=l)
               for i, (p, n, q, s, l) in enumerate(RPH)]
medicines = [dict(id=i + 1, name=n, generic_name=g, manufacturer=MAKERS[m], composition=c, category=cat, form=f, mrp=float(p), prescription_required=bool(rx))
             for i, (n, g, m, c, cat, f, p, rx) in enumerate(M)]
inventory = []
for p in pharmacies:
    chosen = {1, 5, 9, 12, 16, 21} | set(rnd.sample(range(1, 33), 17))
    for m in sorted(chosen):
        r, reorder = rnd.random(), rnd.choice([15, 20, 25, 30])
        qty = 0 if r < .07 else rnd.randint(2, reorder) if r < .22 else rnd.randint(reorder + 8, 190)
        e = rnd.random()
        exp = rnd.randint(-20, -3) if e < .03 else rnd.randint(8, 55) if e < .1 else rnd.randint(120, 760)
        inventory.append(dict(id=len(inventory) + 1, pharmacy_id=p["id"], medicine_id=m, batch_no=f"DEMO-B{rnd.randint(10000, 99999)}",
                              quantity=qty, reorder_level=reorder, expires_in_days=exp))
users = [dict(id=1, name="Aarti Mehra", email="admin@mediconnect.example", role="super_admin", pharmacy_id=None),
         dict(id=2, name="Rohit Malhotra", email="owner@mediconnect.example", role="owner", pharmacy_id=1),
         dict(id=3, name="Ananya Verma", email="pharmacist@mediconnect.example", role="pharmacist", pharmacy_id=1),
         dict(id=4, name="Dev Tomar", email="staff@mediconnect.example", role="staff", pharmacy_id=1),
         dict(id=5, name="Sana Kapoor", email="customer@mediconnect.example", role="customer", pharmacy_id=None),
         dict(id=6, name="Neha Bansal", email="owner.healthplus@mediconnect.example", role="owner", pharmacy_id=2)]
weekly = []
for p in pharmacies:
    now = sum(i["quantity"] for i in inventory if i["pharmacy_id"] == p["id"])
    for w in range(8):
        f = 1 if w == 0 else 1 + rnd.uniform(-.16, .12)
        weekly.append(dict(pharmacy_id=p["id"], days_ago=p["updated_days_ago"] + 7 * w, total_units=round(now * f)))
Path(__file__).with_name("seed.json").write_text(json.dumps(
    dict(demo_password="demo-pass-2468", pharmacies=pharmacies, pharmacists=pharmacists, medicines=medicines,
         inventory=inventory, users=users, weekly=weekly), indent=1), encoding="utf-8")
print(len(medicines), len(inventory), len(weekly))
