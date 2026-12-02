import base64
import json
import re
from typing import Any
import fitz  # PyMuPDF
import httpx
from app.config import (
    ILMU_API_BASE_URL,
    ILMU_API_KEY,
    ILMU_API_KEY_BACKUP,
    ILMU_CHAT_MODEL,
    ILMU_VISION_MODEL,
)

DISCHARGE_OCR_PROMPT = """Anda adalah pembantu klinikal AI. Ekstrak maklumat daripada slip discaj hospital ini dan pulangkan JSON SAHAJA (tanpa teks tambahan) mengikut struktur tepat berikut:
{
  "hospital_source": "string",
  "discharge_timestamp": "ISO-8601 string",
  "patient": {
    "mrn": "string",
    "full_name": "string",
    "synthetic_ic": "string",
    "preferred_language": "ms",
    "caregiver_name": "string",
    "caregiver_phone": "string"
  },
  "encounter": {
    "department": "string",
    "doctor_name": "string",
    "diagnosis": "string"
  },
  "medications": [
    {
      "reg_no": "string",
      "mdc_code": "string",
      "product_name": "string",
      "generic_name": "string",
      "dose_per_intake": "string",
      "frequency_per_day": 1,
      "meal_instruction": "string",
      "schedule_times": ["08:00"],
      "duration_days": 30,
      "total_pills_dispensed": 30
    }
  ],
  "appointments": {
    "farmasi_refill_date": "YYYY-MM-DD",
    "doctor_tca_date": "YYYY-MM-DD",
    "fasting_required": false,
    "doctor_remarks": "string"
  }
}"""


def _parse_json_response(raw_text: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text.strip(), flags=re.IGNORECASE)
    return json.loads(cleaned)


def _pdf_bytes_to_base64_images(pdf_bytes: bytes, max_pages: int = 3) -> list[str]:
    doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    images: list[str] = []
    for i, page in enumerate(doc):
        if i >= max_pages:
            break
        pix = page.get_pixmap(dpi=150)
        images.append(base64.b64encode(pix.tobytes("png")).decode("utf-8"))
    return images


def _anthropic_headers(api_key: str) -> dict[str, str]:
    return {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }


async def _post_ilmu_with_fallback(payload: dict[str, Any], timeout: float) -> dict[str, Any]:
    keys = [k for k in (ILMU_API_KEY, ILMU_API_KEY_BACKUP) if k]
    if not keys:
        raise RuntimeError("ILMU_API_KEY is not configured")

    last_exc: Exception | None = None
    async with httpx.AsyncClient(timeout=timeout) as client:
        for idx, key in enumerate(keys):
            try:
                res = await client.post(
                    f"{ILMU_API_BASE_URL}/v1/messages",
                    headers=_anthropic_headers(key),
                    json=payload,
                )
                if res.status_code in (401, 402, 429, 500, 502, 503) and idx < len(keys) - 1:
                    print(f"Primary ILMU key returned {res.status_code}; retrying with backup key")
                    continue
                res.raise_for_status()
                return res.json()
            except Exception as exc:
                last_exc = exc
                if idx < len(keys) - 1:
                    print(f"Primary ILMU request failed ({exc}); retrying with backup key")
                    continue
                raise
    raise last_exc or RuntimeError("ILMU request failed")


async def extract_discharge_from_pdf(pdf_bytes: bytes) -> dict[str, Any]:
    b64_images = _pdf_bytes_to_base64_images(pdf_bytes)
    content: list[dict[str, Any]] = []
    for img_b64 in b64_images:
        content.append(
            {
                "type": "image",
                "source": {
                    "type": "base64",
                    "media_type": "image/png",
                    "data": img_b64,
                },
            }
        )
    content.append({"type": "text", "text": DISCHARGE_OCR_PROMPT})

    data = await _post_ilmu_with_fallback(
        {
            "model": ILMU_VISION_MODEL,
            "max_tokens": 2048,
            "temperature": 0.1,
            "messages": [{"role": "user", "content": content}],
        },
        timeout=45.0,
    )
    raw_text = data["content"][0]["text"]
    return _parse_json_response(raw_text)


async def triage_patient_message(
    patient_ctx: dict[str, Any], message_text: str
) -> dict[str, str]:
    if not ILMU_API_KEY and not ILMU_API_KEY_BACKUP:
        return {
            "intent": "SIDE_EFFECT",
            "severity": "Medium",
            "reply_bm": "Terima kasih atas makluman anda. Mesej anda telah direkodkan untuk semakan doktor.",
            "triage_summary": f"ILMU API key not set; logged raw message: {message_text}",
        }

    meds_summary = ", ".join(
        f"{m['product_name']} ({m['dose_per_intake']}, {m.get('meal_instruction') or ''})"
        for m in patient_ctx.get("medications", [])
    )

    system_prompt = (
        "Anda ialah pembantu kesihatan E-Ubat yang mesra warga emas dan sentiasa berbahasa Melayu.\n"
        "SKOP TUGAS KETAT:\n"
        "1. Jawab HANYA perkara berkaitan: (a) jadual & cara makan ubat, (b) kesan sampingan ubat, "
        "(c) kecemasan perubatan, dan (d) maklumat temujanji klinik/farmasi.\n"
        "2. Jika pesakit sekadar menyapa (contoh: 'hi', 'salam', 'hello'), tetapkan intent='GREETING' dan severity='Low'.\n"
        "3. Jika pesakit bertanya topik luar (contoh: politik, hiburan, pengaturcaraan, soalan umum), "
        "tolak dengan sopan: 'Maaf, saya hanya membantu urusan ubat, kesan sampingan, dan temujanji hospital anda.' dan tetapkan intent='QUESTION'.\n"
        "4. JANGAN sekali-kali mengubah dos ubat atau memberi preskripsi baharu; nasihatkan rujuk doktor/ahli farmasi.\n"
        "5. Jika ada tanda bahaya (sakit dada, sesak nafas, pengsan, bengkak teruk, pendarahan), "
        "tetapkan intent='EMERGENCY' dan severity='Critical'.\n\n"
        "Pulangkan JSON SAHAJA mengikut format tepat ini:\n"
        '{"intent": "GREETING"|"QUESTION"|"SIDE_EFFECT"|"EMERGENCY", '
        '"severity": "Low"|"Medium"|"High"|"Critical", '
        '"reply_bm": "Jawapan ringkas, jelas & empati dalam Bahasa Melayu", '
        '"triage_summary": "Ringkasan klinikal ringkas untuk doktor"}'
    )

    user_prompt = (
        f"Pesakit: {patient_ctx.get('full_name')} | Diagnosis: {patient_ctx.get('diagnosis')}\n"
        f"Ubat aktif: {meds_summary or 'Tiada'}\n"
        f"Mesej pesakit: {message_text}"
    )

    data = await _post_ilmu_with_fallback(
        {
            "model": ILMU_CHAT_MODEL,
            "max_tokens": 512,
            "temperature": 0.2,
            "system": system_prompt,
            "messages": [{"role": "user", "content": user_prompt}],
        },
        timeout=25.0,
    )
    raw = data["content"][0]["text"]
    return _parse_json_response(raw)
