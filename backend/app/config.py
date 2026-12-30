from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg://mediconnect:mediconnect@localhost:5432/mediconnect"
    secret_key: str  # no default: the API must not start with a guessable key
    token_minutes: int = 60
    cors_origins: str = "http://localhost:5173"
    seed_demo: bool = False
    static_dir: str = ""  # the built frontend, when one server hosts both

    @field_validator("secret_key")
    @classmethod
    def strong_key(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        return v

    @field_validator("database_url")
    @classmethod
    def use_psycopg3(cls, v: str) -> str:
        # Hosts such as Render hand out postgres:// or postgresql:// URLs
        for prefix in ("postgres://", "postgresql://"):
            if v.startswith(prefix):
                return "postgresql+psycopg://" + v[len(prefix):]
        return v


settings = Settings()
