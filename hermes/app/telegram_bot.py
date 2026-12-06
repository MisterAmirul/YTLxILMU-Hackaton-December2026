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
    get_active_medications_by_chat_id,
    get_conn,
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


def build_medication_status_keyboard(
    meds: list[dict], taken_ids: set[str]
) -> InlineKeyboardMarkup:
    """Keyboard showing each medication individually; already-taken ones disabled (✅).
    Shows 'Ada kesan sampingan' only after at least one medication is confirmed taken.
    """
    buttons = []
    for m in meds:
        pid = str(m["prescription_id"])
        if pid in taken_ids:
            buttons.append(
                [InlineKeyboardButton(f"✅ {m['product_name'][:22]} — sudah direkod", callback_data=f"noop:{pid}")]
            )
        else:
            buttons.append(
                [InlineKeyboardButton(f"Dah makan: {m['product_name'][:22]}", callback_data=f"taken:{pid}")]
            )
    if taken_ids:
        buttons.append([InlineKeyboardButton("Ada kesan sampingan", callback_data="side_effect:menu")])
    return InlineKeyboardMarkup(buttons)


async def refresh_medication_message(query, chat_id: str, confirm_line: str) -> None:
    """Re-render the reminder message: keep all buttons, mark taken ones ✅."""
    meds = get_active_medications_by_chat_id(chat_id)
    if not meds:
        await query.edit_message_text(confirm_line)
        return

    # Meds already confirmed as TAKEN in DB for this patient (last 30 minutes)
    patient = get_patient_by_chat_id(chat_id)
    taken_ids: set[str] = set()
    if patient:
        with get_conn() as conn, conn.cursor() as cur:
            cur.execute(
                """
                SELECT DISTINCT prescription_id FROM interaction_logs
                WHERE patient_id = %s
                  AND event_type = 'MED_REMINDER' AND status = 'TAKEN'
                  AND created_at > NOW() - INTERVAL '30 minutes'
                """,
                (patient["id"],),
            )
            taken_ids = {str(r["prescription_id"]) for r in cur.fetchall() if r["prescription_id"]}

    med_lines = "\n".join(
        f"{'✅' if str(m['prescription_id']) in taken_ids else '•'} {m['product_name']} — {m['dose_per_intake']}"
        + (f" ({m['meal_instruction']})" if m.get("meal_instruction") else "")
        for m in meds
    )
    text = (
        f"Peringatan Ubat E-Ubat\n\n"
        f"Hai {meds[0]['full_name']}, sudah tiba masanya untuk mengambil ubat anda:\n"
        f"{med_lines}\n\n{confirm_line}"
    )
    await query.edit_message_text(
        text, reply_markup=build_medication_status_keyboard(meds, taken_ids)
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
        await refresh_medication_message(
            query,
            chat_id,
            f"Syabas {res['full_name']}! Rekod '{res['product_name']}' telah disimpan.{refill_note}",
        )
        return

    if action == "noop":
        # Already-taken button tapped: just acknowledge silently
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

    try:
        await update.effective_chat.send_action("typing")
    except Exception:
        pass
    try:
        triage = await triage_patient_message(patient, update.message.text)
    except Exception as exc:
        print(f"triage_patient_message failed: {exc}")
        triage = {
            "intent": "SIDE_EFFECT",
            "severity": "Medium",
            "reply_bm": (
                "Terima kasih atas makluman anda. Mesej anda telah direkodkan untuk semakan Pegawai Perubatan. "
                "Jika mengalami gejala teruk seperti sakit dada atau sesak nafas, sila hubungi 999 segera."
            ),
            "triage_summary": f"Fallback triage (AI error): {update.message.text}",
        }
    intent = triage.get("intent", "QUESTION")
    severity = triage.get("severity", "Low")
    if intent == "EMERGENCY" or severity == "Critical":
        event_type = "EMERGENCY"
        status = "ALERT"
    elif intent == "SIDE_EFFECT":
        event_type = "SIDE_EFFECT"
        status = "ALERT" if severity in ("High", "Medium") else "SENT"
    elif intent == "RESCHEDULE":
        event_type = "APPOINTMENT_ARRIVAL"
        status = "ALERT"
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

    try:
        await update.message.reply_text(reply_text)
    except Exception:
        await update.message.reply_text(reply_text)


def build_telegram_app() -> Application | None:
    if not TELEGRAM_BOT_TOKEN:
        return None
    app = (
        Application.builder()
        .token(TELEGRAM_BOT_TOKEN)
        .connect_timeout(20.0)
        .read_timeout(20.0)
        .write_timeout(20.0)
        .pool_timeout(20.0)
        .build()
    )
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


def medication_keyboard_multi(meds: list[dict]) -> InlineKeyboardMarkup:
    """One button per medication; side-effect button appears only after 'Dah makan' is tapped."""
    buttons = [
        [InlineKeyboardButton(f"Dah makan: {m['product_name'][:22]}", callback_data=f"taken:{m['prescription_id']}")]
        for m in meds
    ]
    return InlineKeyboardMarkup(buttons)


def appointment_keyboard(appointment_id: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(
        [[InlineKeyboardButton("Sudah sampai hospital", callback_data=f"arrived:{appointment_id}")]]
    )
