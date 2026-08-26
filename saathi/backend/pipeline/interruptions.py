from ..services.logging import logger


def configure_vad(stt_service):
    try:
        stt_service.update_settings(
            vad_signals=True,
            high_vad_sensitivity=True,
        )
        logger.info("VAD configured with high sensitivity")
    except Exception as e:
        logger.warning(f"Could not configure VAD: {e}")


def handle_interruption(pipeline):
    try:
        pipeline.stop_tts()
        logger.info("TTS interrupted")
    except Exception as e:
        logger.warning(f"Interruption failed: {e}")


