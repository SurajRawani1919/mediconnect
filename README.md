# MediConnect

A pharmacy management platform: public pharmacy pages, a shared medicine catalogue, counted stock, QR labels and a role-based dashboard.

**Live demo:** https://surajrawani1919.github.io/mediconnect/

> **Demo data.** Every pharmacy, person, medicine brand, price, licence and registration number is fictional. All identifiers start with `DEMO-` and none is a government credential. This is a portfolio project, not a medical service.

![Home page](docs/screenshots/home-desktop.webp)
![Dashboard](docs/screenshots/dashboard-desktop.webp)

<p><img src="docs/screenshots/home-mobile.webp" width="30%" alt="Home page on a phone"> <img src="docs/screenshots/dashboard-mobile.webp" width="30%" alt="Dashboard on a phone"> <img src="docs/screenshots/weekly-count-mobile.webp" width="30%" alt="Weekly count on a phone"></p>

## Try it

Open the live demo, choose **Sign in**, and pick a role. The published accounts all use the password `demo-pass-2468`.

| Role | Email | Can |
|---|---|---|
| Super admin | `admin@mediconnect.example` | Everything, across all pharmacies |
| Pharmacy owner | `owner@mediconnect.example` | Run CityCare: people, team, stock, audit log |
| Registered pharmacist (demo) | `pharmacist@mediconnect.example` | Stock lines, batches, expiry dates |
| Pharmacy staff | `staff@mediconnect.example` | Quantities and the weekly count |
| Customer | `customer@mediconnect.example` | Public pages and saved pharmacies |

### How the live demo differs from the full stack

GitHub Pages only serves files, so the live demo has no server. `frontend/src/lib/demoApi.ts` answers the same API paths inside the browser and keeps data in `localStorage`. Each visitor has a private copy, and nothing they type leaves their device. Real security (hashed passwords, signed tokens, isolation between pharmacies) is enforced by the FastAPI backend, which you run as below. One browser test script runs against both.

## Run the full stack

With Docker:

```sh
SECRET_KEY=$(openssl rand -base64 48) docker compose up --build
# http://localhost:8000
```

Without Docker (Python 3.12+, Node 24+, PostgreSQL):

```sh
cd backend
python -m venv .venv && . .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                           # set SECRET_KEY and DATABASE_URL
alembic upgrade head
uvicorn app.main:app --reload                  # http://localhost:8000/docs

cd ../frontend
npm install
npm run dev                                    # http://localhost:5173
```

To host the full stack, `render.yaml` describes the app and its database for [Render](https://render.com): New, Blueprint, pick this repository.

## How it is built

```
shared/seed.json        the fictional data, used by both sides (build_seed.py generates it)
backend/app/            FastAPI, SQLAlchemy 2, PostgreSQL, Alembic
  deps.py               who is calling, what their role allows, which pharmacy they may touch
  services.py           stock status, alerts and overview figures
  routers/              auth, public, catalogue, stock, admin
frontend/src/           React 19, Vite, TypeScript, Tailwind CSS 4, React Router, Lucide
  lib/api.ts            one client, two back ends: HTTP or the in-browser demo
  components/           table, form, dialog, charts, QR label
  pages/public, app     the website and the dashboard
frontend/src/three/     3D medicine models and the live hero stage
frontend/design/        shelf drawing source, and the script that renders medicine pictures
```

Security notes:

- Passwords use Argon2. Tokens last an hour and stop working when an account is switched off or its password changes.
- Another pharmacy's records return 404, so their existence is not revealed.
- Public sign-up only creates customers.
- Public responses leave out batch numbers and reorder levels.
- Sign-in and public forms are rate limited per process. Use a shared store before running several workers.
- Set `SEED_DEMO=false` for anything but a demo: the seeded passwords are public.

## Tests

```sh
cd backend && pytest                                     # SQLite; set DATABASE_URL to a *test* database for PostgreSQL
cd frontend && node e2e/flows.mjs http://localhost:5173/ # 15 workflows in Edge, against freshly seeded data
```

`BROWSER_CHANNEL=chrome` runs the browser tests in Chrome.

## Publish the demo

```sh
cd frontend && npm run build:demo   # then push dist/ to the gh-pages branch
```

`VITE_BASE` in `frontend/.env.demo` must match the repository name.

## Credits

Design direction from Hallmark's "Dose" theme, retuned. Final visual audit with [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0). The shelf drawing uses the engine of `@lucasmarkes/hairline`. The home page follows a product-carousel reel the owner chose as a reference. The medicines are original 3D models built with [three.js](https://threejs.org) (MIT), because the brands are invented and real packaging would mislabel them; `node design/render-medicines.mjs` renders the catalogue pictures from the same models. Fonts: Schibsted Grotesk, Instrument Sans, Anton, Source Serif 4 and DM Mono (SIL OFL). Icons: Lucide (ISC).
