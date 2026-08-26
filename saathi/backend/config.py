from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field
import os


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Sarvam
    sarvam_api_key: str = Field(default="", alias="SARVAM_API_KEY")
    # Sarvam speech/language providers are modular; swap these to change
    # provider without touching the pipeline code.
    stt_service: str = Field(default="sarvam", alias="STT_SERVICE")
    stt_model: str = Field(default="saaras:v1", alias="STT_MODEL")
    stt_language: str = Field(default="", alias="STT_LANGUAGE")  # empty = auto-detect
    tts_service: str = Field(default="sarvam", alias="TTS_SERVICE")
    tts_model: str = Field(default="bulbul:v3", alias="TTS_MODEL")
    tts_voice: str = Field(default="shubh", alias="TTS_VOICE")
    llm_service: str = Field(default="sarvam", alias="LLM_SERVICE")
    llm_model: str = Field(default="sarvam-105b", alias="LLM_MODEL")
    llm_base_url: str = Field(default="", alias="LLM_BASE_URL")
    llm_api_key: str = Field(default="", alias="LLM_API_KEY")

    # Farmilink backend
    farmilink_api_url: str = Field(default="http://localhost:3001/api", alias="FARMILINK_API_URL")
    farmilink_api_key: str = Field(default="", alias="FARMILINK_API_KEY")

    # Server
    host: str = Field(default="0.0.0.0", alias="HOST")
    port: int = Field(default=8000, alias="PORT")
    ws_allowed_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:5173"], alias="WS_ALLOWED_ORIGINS"
    )
    pipecat_log_level: str = Field(default="INFO", alias="PIPECAT_LOG_LEVEL")
    session_timeout_secs: int = Field(default=1800, alias="SESSION_TIMEOUT_SECS")
    # Greeting sent by the agent when a voice session connects.
    greeting_enabled: bool = Field(default=True, alias="GREETING_ENABLED")


settings = Settings()
