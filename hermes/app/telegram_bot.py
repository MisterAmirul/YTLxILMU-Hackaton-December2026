from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    MessageHandler,
    filters,
)
from app.config import TELEGRAM_BOT_TOKEN
from app.db import (
    confirm_medication_taken,
    get_patient_by_chat_id,
    log_interaction,
    mark_appointment_arrived,
    pair_patient_telegram,
)
from app.ilmu_client import triage_patient_message


async def handle_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not update.effective_chat:
        return

    chat_id = str(update.effective_chat.id)
    username = update.effective_user.username if update.effective_user else None

    if not context.args:
        await update.message.reply_text(
            "Salam sejahtera! Sila imbas kod QR E-Ubat anda (atau hantar `/start <MRN>`) untuk mengaktifkan peringatan ubat."
        )
        return

    mrn = context.args[0].strip()
    patient = pair_patient_telegram(mrn, chat_id, f"@{username}" if username else None)
    if not patient:
        await update.message.reply_text(
            f"Maaf, rekod MRN `{mrn}` tidak ditemui. Sila hubungi pihak klinik atau farmasi."
        )
        return

    med_lines = "\n".join(
        f"• {m['product_name']} ({m['dose_per_intake']}) — {', '.join(m['schedule_times'] or [])}"
        for m in patient.get("medications", [])
    )

    await update.message.reply_text(
        f"Selamat datang, {patient['full_name']}!\n"
        f"Bot E-Ubat (ILMU AI) kini aktif untuk MRN {patient['mrn']}.\n\n"
        f"Diagnosis: {patient['diagnosis']}\n"
        f"Jadual Ubat Anda:\n{med_lines or 'Tiada ubat aktif.'}\n\n"
        "Saya akan mengingatkan anda setiap waktu makan ubat. Jika ada kesan sampingan atau kecemasan, terus balas mesej di sini."
    )


async def handle_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    if not query or not query.data or not update.effective_chat:
        return
    await query.answer()

    chat_id = str(update.effective_chat.id)
    action, target_id = query.data.split(":", 1)

    if action == "taken":
        res = confirm_medication_taken(chat_id, target_id)
        if not res:
            await query.edit_message_text("Akaun belum dipadankan. Sila imbas kod QR anda semula.")
            return
        remaining = res.get("remaining_pills")
        refill_note = (
            f"\nBaki ubat tinggal {remaining} biji. Sila rancang pengambilan ubat susulan (MyUBAT)."
            if remaining is not None and remaining <= 5
            else f"\nBaki ubat: {remaining} biji." if remaining is not None else ""
        )
        await query.edit_message_text(
            f"Syabas {res['full_name']}! Rekod 'Dah makan ubat' ({res['product_name']}) telah disimpan.{refill_note}"
        )
        return

    patient = get_patient_by_chat_id(chat_id)
    if not patient:
        await query.edit_message_text("Akaun belum dipadankan. Sila imbas kod QR anda semula.")
        return

    if action == "side_effect":
        await query.message.reply_text(
            "Baik, sila nyatakan gejala atau kesan sampingan yang anda alami sekarang dalam Bahasa Melayu."
        )

    elif action == "arrived":
        apt = mark_appointment_arrived(target_id)
        log_interaction(
            patient_id=str(patient["id"]),
            event_type="APPOINTMENT_ARRIVAL",
            status="ARRIVED",
            patient_reply="Sudah sampai hospital",
            appointment_id=target_id,
        )
        dept = apt["department"] if apt else "klinik"
        await query.edit_message_text(
            f"Terima kasih! Kehadiran anda di {dept} telah dimaklumkan kepada pihak klinik."
        )


async def handle_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not update.message or not update.message.text or not update.effective_chat:
        return

    chat_id = str(update.effective_chat.id)
    patient = get_patient_by_chat_id(chat_id)
    if not patient:
        await update.message.reply_text(
            "Sila imbas kod QR E-Ubat anda terlebih dahulu untuk mengaktifkan akaun."
        )
        return

    triage = await triage_patient_message(patient, update.message.text)
    intent = triage.get("intent", "QUESTION")
    severity = triage.get("severity", "Low")
    if intent == "EMERGENCY" or severity == "Critical":
        event_type = "EMERGENCY"
        status = "ALERT"
    elif intent == "SIDE_EFFECT":
        event_type = "SIDE_EFFECT"
        status = "ALERT" if severity in ("High", "Medium") else "SENT"
    else:
        event_type = "CHAT"
        status = "SENT"

    reply_text = triage.get(
        "reply_bm",
        "Terima kasih. Mesej anda telah direkodkan untuk perhatian doktor.",
    )
    if severity == "Critical" and patient.get("caregiver_phone"):
        reply_text += f"\n\nSila ke Jabatan Kecemasan (ED) segera. Waris ({patient.get('caregiver_name', 'Penjaga')}) juga boleh dihubungi di {patient['caregiver_phone']}."

    summary_with_reply = f"{triage.get('triage_summary', '')} | Bot: {reply_text}".strip(" |")

    log_interaction(
        patient_id=str(patient["id"]),
        event_type=event_type,
        status=status,
        patient_reply=update.message.text,
        ai_triage_summary=summary_with_reply,
        severity=severity,
    )

    await update.message.reply_text(reply_text)


def build_telegram_app() -> Application | None:
    if not TELEGRAM_BOT_TOKEN:
        return None
    app = Application.builder().token(TELEGRAM_BOT_TOKEN).build()
    app.add_handler(CommandHandler("start", handle_start))
    app.add_handler(CallbackQueryHandler(handle_callback))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, handle_text))
    return app


def medication_keyboard(prescription_id: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [
            [
                InlineKeyboardButton("Dah makan ubat", callback_data=f"taken:{prescription_id}"),
                InlineKeyboardButton("Ada kesan sampingan", callback_data=f"side_effect:{prescription_id}"),
            ]
        ]
    )


def appointment_keyboard(appointment_id: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton("Sudah sampai hospital", callback_data=f"arrived:{appointment_id}")]]
    )
