import os
from dotenv import load_dotenv

load_dotenv()

PORT = int(os.getenv("PORT", "8000"))
DATABASE_URL = os.getenv("DATABASE_URL", "")
ILMU_API_BASE_URL = os.getenv("ILMU_API_BASE_URL", "https://api.ilmu.ai/anthropic").rstrip("/")
ILMU_API_KEY = os.getenv("ILMU_API_KEY", "")
ILMU_API_KEY_BACKUP = os.getenv("ILMU_API_KEY_BACKUP", "")
ILMU_VISION_MODEL = os.getenv("ILMU_VISION_MODEL", "ilmu-vision-v1.3")
ILMU_CHAT_MODEL = os.getenv("ILMU_CHAT_MODEL", "ilmu-mini-v3.3")
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
