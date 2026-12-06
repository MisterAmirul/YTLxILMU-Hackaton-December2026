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
      "schedule_times": ["08:00"], // WAJIB format 24-jam HH:MM (contoh: "08:00", "22:30", bukan "10:30 PM")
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


def _normalize_hhmm(raw_time: str) -> str:
    s = raw_time.strip().upper()
    m = re.match(r"^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$", s)
    if not m:
        return raw_time.strip()
    hour = int(m.group(1))
    minute = int(m.group(2))
    ampm = m.group(3)
    if ampm == "PM" and hour < 12:
        hour += 12
    elif ampm == "AM" and hour == 12:
        hour = 0
    return f"{hour:02d}:{minute:02d}"


def _normalize_schedule_times(parsed: dict[str, Any]) -> dict[str, Any]:
    for med in parsed.get("medications") or []:
        if isinstance(med, dict) and isinstance(med.get("schedule_times"), list):
            med["schedule_times"] = [
                _normalize_hhmm(str(t)) for t in med["schedule_times"] if str(t).strip()
            ]
    return parsed


def _parse_json_response(raw_text: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text.strip(), flags=re.IGNORECASE)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def _extract_text_from_ilmu_response(data: dict[str, Any]) -> str:
    content = data.get("content") or []
    text_parts = [
        block["text"]
        for block in content
        if isinstance(block, dict) and block.get("type") == "text" and block.get("text")
    ]
    if text_parts:
        return "\n".join(text_parts)
    for block in content:
        if isinstance(block, dict) and isinstance(block.get("text"), str):
            return block["text"]
    raise KeyError(f"No text block in ILMU response content: {content}")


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
    raw_text = _extract_text_from_ilmu_response(data)
    return _normalize_schedule_times(_parse_json_response(raw_text))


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
        f"{m['product_name']} ({m['dose_per_intake']}, {m.get('meal_instruction') or 'ikut arahan'}, baki {m.get('remaining_pills', '?')} biji)"
        for m in patient_ctx.get("medications", [])
    )

    appts_summary = ", ".join(
        f"{a['appointment_type']} di {a['department']} pada {a['scheduled_str']}"
        + (" [PERLU PUASA]" if a.get("fasting_required") else "")
        + (f" (Catatan: {a['doctor_remarks']})" if a.get("doctor_remarks") else "")
        for a in patient_ctx.get("appointments", [])
    )

    system_prompt = (
        "Anda ialah Pembantu Perubatan AI E-Ubat yang berpengetahuan klinikal, mesra warga emas, dan sentiasa berbahasa Melayu.\n"
        "SKOP TUGAS & PERATURAN KLINIKAL:\n"
        "1. Jawab HANYA perkara berkaitan: (a) jadual, dos & cara makan ubat pesakit, (b) konsultasi & tip keselamatan kesan sampingan ubat, "
        "(c) kecemasan perubatan, dan (d) maklumat atau permintaan tukar tarikh temujanji klinik/farmasi.\n"
        "2. Jika pesakit sekadar menyapa (contoh: 'hi', 'salam', 'hello'), tetapkan intent='GREETING' dan severity='Low'.\n"
        "3. KESAN SAMPINGAN (SIDE_EFFECT): Terangkan secara ringkas punca yang mungkin daripada ubat aktif mereka dan beri tip penjagaan kendiri yang selamat "
        "(contoh: pening ringan -> duduk/bangun perlahan dan minum air; ketidakselesaan perut -> ambil ubat selepas makan; bengkak kaki/ruam -> pantau dan maklumkan doktor). "
        "JANGAN sekali-kali mengubah dos atau menghentikan ubat tanpa arahan doktor/ahli farmasi.\n"
        "4. KECEMASAN (EMERGENCY): Jika pesakit mengadu sakit dada, sesak nafas, pengsan, bengkak muka/lidah, atau pendarahan teruk, "
        "tetapkan intent='EMERGENCY', severity='Critical', dan WAJIB nyatakan:\n"
        "   - Hubungi 999 segera untuk ambulans/kecemasan di Malaysia.\n"
        "   - Atau terus ke Jabatan Kecemasan & Trauma Hospital Cyberjaya (beroperasi 24/7) / talian utama 03-8873 3500.\n"
        "5. TUKAR TEMUJANJI (RESCHEDULE): Jika pesakit mahu menukar/menjadualkan semula tarikh TCA atau ambil ubat farmasi, "
        "tetapkan intent='RESCHEDULE', severity='Medium', dan maklumkan bahawa permintaan mereka telah direkodkan untuk tindakan Pegawai Perubatan/Klinik "
        "(mereka juga boleh menghubungi Hospital Cyberjaya di 03-8873 3500).\n"
        "6. Jika pesakit bertanya topik luar (politik, hiburan, pengaturcaraan, soalan umum), tolak dengan sopan: "
        "'Maaf, saya hanya membantu urusan ubat, kesan sampingan, dan temujanji hospital anda.' (intent='QUESTION').\n\n"
        "Pulangkan JSON SAHAJA mengikut format tepat ini:\n"
        '{"intent": "GREETING"|"QUESTION"|"SIDE_EFFECT"|"EMERGENCY"|"RESCHEDULE", '
        '"severity": "Low"|"Medium"|"High"|"Critical", '
        '"reply_bm": "Jawapan konsultasi yang jelas, empati & mudah difahami warga emas dalam Bahasa Melayu", '
        '"triage_summary": "Ringkasan klinikal / tindakan untuk doktor & pegawai perubatan"}'
    )

    user_prompt = (
        f"Pesakit: {patient_ctx.get('full_name')} | Diagnosis: {patient_ctx.get('diagnosis')}\n"
        f"Ubat aktif: {meds_summary or 'Tiada'}\n"
        f"Temujanji akan datang: {appts_summary or 'Tiada'}\n"
        f"Mesej pesakit: {message_text}"
    )

    data = await _post_ilmu_with_fallback(
        {
            "model": ILMU_CHAT_MODEL,
            "max_tokens": 700,
            "temperature": 0.2,
            "system": system_prompt,
            "messages": [{"role": "user", "content": user_prompt}],
        },
        timeout=25.0,
    )
    raw = _extract_text_from_ilmu_response(data)
    return _parse_json_response(raw)
