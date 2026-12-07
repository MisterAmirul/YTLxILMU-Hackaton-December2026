from contextlib import asynccontextmanager
from datetime import datetime
from typing import Optional
from zoneinfo import ZoneInfo
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from pydantic import BaseModel
from app.config import PORT
from app.db import (
    get_appointment_with_patient,
    get_demo_medication_reminders,
    get_due_appointment_reminders_24h,
    get_due_medication_reminders,
    log_interaction,
    mark_appointment_reminded,
)
from app.ilmu_client import extract_discharge_from_pdf
from app.telegram_bot import (
    appointment_keyboard,
    build_telegram_app,
    medication_keyboard_multi,
)

MYT = ZoneInfo("Asia/Kuala_Lumpur")
telegram_app = build_telegram_app()
scheduler = AsyncIOScheduler(timezone=MYT)


async def send_due_reminders() -> None:
    if not telegram_app:
        return
    hhmm = datetime.now(MYT).strftime("%H:%M")
    due_items = get_due_medication_reminders(hhmm)

    # Group by patient so each patient gets 1 message with ALL their due meds
    grouped: dict[str, list[dict]] = {}
    for item in due_items:
        grouped.setdefault(str(item["patient_id"]), []).append(item)

    for patient_id, meds in grouped.items():
        first = meds[0]
        try:
            med_lines = "\n".join(
                f"• {m['product_name']} — {m['dose_per_intake']}"
                + (f" ({m['meal_instruction']})" if m.get("meal_instruction") else "")
                for m in meds
            )
            text = (
                f"Peringatan Ubat E-Ubat ({hhmm})\n\n"
                f"Hai {first['full_name']}, sudah tiba masanya untuk mengambil ubat anda:\n"
                f"{med_lines}"
            )
            await telegram_app.bot.send_message(
                chat_id=first["telegram_chat_id"],
                text=text,
                reply_markup=medication_keyboard_multi(meds),
            )
            for m in meds:
                log_interaction(
                    patient_id=patient_id,
                    event_type="MED_REMINDER",
                    status="SENT",
                    medication_name=m["product_name"],
                    prescription_id=str(m["prescription_id"]),
                    patient_reply=f"Peringatan automatik dihantar ({hhmm})",
                )
        except Exception as exc:
            print(f"Failed to send reminder to {first.get('mrn')}: {exc}")


async def _send_appointment_telegram(apt: dict) -> None:
    if not telegram_app:
        return
    fasting_line = "\nNota: Sila berpuasa mulai 10 malam sebelum hadir." if apt.get("fasting_required") else ""
    remarks_line = f"\nCatatan Doktor: {apt['doctor_remarks']}" if apt.get("doctor_remarks") else ""

    await telegram_app.bot.send_message(
        chat_id=apt["telegram_chat_id"],
        text=(
            f"Peringatan Temujanji E-Ubat\n\n"
            f"Hai {apt['full_name']}, anda mempunyai temujanji di {apt['department']} pada {apt['scheduled_str']}."
            f"{fasting_line}{remarks_line}"
        ),
        reply_markup=appointment_keyboard(str(apt["id"])),
    )


async def send_due_appointment_reminders() -> None:
    if not telegram_app:
        return
    for apt in get_due_appointment_reminders_24h():
        try:
            await _send_appointment_telegram(apt)
            mark_appointment_reminded(str(apt["id"]))
        except Exception as exc:
            print(f"Failed to send 24h appointment reminder for {apt.get('id')}: {exc}")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    scheduler.add_job(send_due_reminders, "cron", second=0)
    scheduler.add_job(send_due_appointment_reminders, "cron", second=15)
    scheduler.start()

    if telegram_app:
        await telegram_app.initialize()
        await telegram_app.start()
        if telegram_app.updater:
            await telegram_app.updater.start_polling()

    yield

    scheduler.shutdown(wait=False)
    if telegram_app:
        if telegram_app.updater:
            await telegram_app.updater.stop()
        await telegram_app.stop()
        await telegram_app.shutdown()


app = FastAPI(title="E-Ubat Hermes + ILMU Agent", lifespan=lifespan)


class SyncPatientRequest(BaseModel):
    patientId: str
    mrn: str


class RemindAppointmentRequest(BaseModel):
    appointmentId: str
    patientId: str


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "hermes",
        "telegramConfigured": telegram_app is not None,
    }


@app.post("/parse-pdf")
async def parse_pdf(file: UploadFile = File(...)):
    try:
        pdf_bytes = await file.read()
        return await extract_discharge_from_pdf(pdf_bytes)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@app.post("/sync-patient")
async def sync_patient(req: SyncPatientRequest):
    return {"status": "synced", "patientId": req.patientId, "mrn": req.mrn}


@app.post("/remind-appointment")
async def remind_appointment(req: RemindAppointmentRequest):
    if not telegram_app:
        raise HTTPException(status_code=503, detail="TELEGRAM_BOT_TOKEN not configured")

    apt = get_appointment_with_patient(req.appointmentId)
    if not apt or not apt.get("telegram_chat_id"):
        raise HTTPException(status_code=404, detail="Patient not paired on Telegram")

    await _send_appointment_telegram(apt)
    mark_appointment_reminded(str(apt["id"]))
    return {"status": "sent"}


@app.post("/cron/trigger-now")
async def trigger_cron_now(
    mrn: Optional[str] = Query(default=None),
    hhmm: Optional[str] = Query(default=None),
):
    if not telegram_app:
        raise HTTPException(status_code=503, detail="TELEGRAM_BOT_TOKEN not configured")

    label = hhmm or datetime.now(MYT).strftime("%H:%M")
    items = get_demo_medication_reminders(mrn=mrn, hhmm=hhmm)

    # Group by patient so each patient gets 1 clean structured message instead of multiple separate messages
    grouped: dict[str, list[dict]] = {}
    for item in items:
        grouped.setdefault(str(item["patient_id"]), []).append(item)
    sent_count = 0
    for patient_id, meds in grouped.items():
        first = meds[0]
        med_lines = "\n".join(
            f"• {m['product_name']} — {m['dose_per_intake']}"
            + (f" ({m['meal_instruction']})" if m.get("meal_instruction") else "")
            for m in meds
        )
        text = (
            f"Peringatan Ubat E-Ubat ({label})\n\n"
            f"Hai {first['full_name']}, sudah tiba masanya untuk mengambil ubat anda:\n"
            f"{med_lines}"
        )
        await telegram_app.bot.send_message(
            chat_id=first["telegram_chat_id"],
            text=text,
            reply_markup=medication_keyboard_multi(meds),
        )
        for m in meds:
            log_interaction(
                patient_id=patient_id,
                event_type="MED_REMINDER",
                status="SENT",
                medication_name=m["product_name"],
                prescription_id=str(m["prescription_id"]),
                patient_reply=f"Peringatan demo dihantar ({label})",
            )
            sent_count += 1

    return {"status": "triggered", "sentCount": sent_count, "mrn": mrn, "hhmm": label}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=PORT)

