from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = "postgresql+psycopg2://kisan:change_me@postgres:5432/kisannexus"
    jwt_secret: str = "kisannexus-development-only-key-change-me-32b"
    jwt_expire_min: int = 30
    field_encryption_key: str = ""
    ml_service_url: str = "http://ml-service:8001"
    ml_internal_token: str = ""
    data_gov_in_api_key: str = ""
    cors_origins: str = "http://localhost:8080,http://localhost:5173,http://localhost:5174"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
