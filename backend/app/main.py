from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from starlette.exceptions import HTTPException

from .config import settings
from .db import SessionLocal
from .deps import Db
from .routers import admin, auth, catalogue, public, stock
from .seed import seed


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.seed_demo:
        with SessionLocal() as db:
            seed(db)
    yield


app = FastAPI(title="MediConnect API", description="Demonstration project. All data is fictional.", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.cors_origins.split(",") if o.strip()],
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "no-referrer"
    if request.headers.get("authorization"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/api/health", tags=["Health"])
def health(db: Db) -> dict:
    db.execute(text("SELECT 1"))
    return {"status": "ok"}


for module in (auth, public, catalogue, stock, admin):
    app.include_router(module.router, prefix="/api")


class SinglePageApp(StaticFiles):
    """Serves the built frontend, handing unknown paths to the browser router."""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as e:
            if e.status_code != 404 or path.replace("\\", "/").startswith(("api/", "assets/")):
                raise
            return await super().get_response("index.html", scope)


if settings.static_dir and Path(settings.static_dir).is_dir():
    app.mount("/", SinglePageApp(directory=settings.static_dir, html=True))
