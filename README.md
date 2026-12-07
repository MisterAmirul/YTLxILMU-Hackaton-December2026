# E-Ubat
### Paperless Hospital Discharge & AI Medication Companion

<img width="1920" height="1080" alt="e-ubat-banner-16x9" src="https://github.com/user-attachments/assets/2112a114-eaa2-47b0-9afc-3b95da6aefc0" />


<br />

> **Developed by Team x314** — **KAiLA Lab**, Universiti Kuala Lumpur Malaysian Institute of Information Technology (**UniKL MIIT**)  
> *Knowledge of Artificial Intelligence, Learning and Automation*  
> **Hackathon:** YTL AI Labs — ILMUcode: Jom Bina Hackathon (1–8 December 2026)  
> **Infrastructure:** Malaysian Data Residency (`ap-southeast-5` + YTL ILMU Sovereign AI)

---
**E-Ubat** bridges the post-discharge care gap for elderly patients and caregivers in Malaysia. It converts complex hospital discharge summaries (*Ringkasan Discaj* — containing diagnosis, `OD`/`BD`/`TDS` prescriptions, and `TCA` follow-up appointments) into automated, one-tap **Bahasa Melayu Telegram reminders** and **real-time AI symptom triage** powered by **YTL ILMU**.

### Contributors
* **Muhamad Amirul Hezzat Bin Wan Ahmad** (`52101324057`)
* **Nor Farzana Aqilah Binti Mohamad Yusri** (`52101324388`)

---

## Live Links & Hackathon Submission Artifacts

* **Live Caregiver & Nurse Portal (`Main`):** https://yt-lx-ilmu-hackaton-december2026.vercel.app/
* **Live Hospital HIS Simulator (`Simulator`):** https://hospital-simulator-one.vercel.app/
* **Demo Video (Max 2 Minutes):** *[Replace with your YouTube / Loom / Google Drive Link]*
* **GitHub Repository:** https://github.com/MisterAmirul/YTLxILMU-Hackaton-December2026

---

## Problem Statement & Solution

* **The Problem:** Elderly patients discharged from Malaysian public hospitals frequently struggle with tiny-print discharge slips, English medical abbreviations (`OD`, `BD`, `TDS`, `TCA`), and multi-drug schedules—leading to missed doses, accidental double-dosing, missed specialist follow-ups, and unmonitored side effects.
* **The Solution:** E-Ubat ingests digital hospital discharge PDFs, uses **YTL ILMU Vision (`ilmu-vision-v1.3`)** to extract structured medication and appointment schedules, and generates a **unique patient-bound Telegram QR code** inside the Main E-Ubat Portal. At discharge, the nurse or caregiver simply lets the patient (or caregiver) scan that QR code to link their Telegram account—unlocking automated Bahasa Melayu medication & `TCA` reminders and real-time AI triage with **zero new app installations**.

---

## How E-Ubat Works (User & Patient Experience)

E-Ubat is designed so elderly patients **never need to install a new app or learn a complex interface**:

1. **Hospital Discharge (HIS Simulator):**  
   A clinician triggers or uploads a patient's paperless *Ringkasan Discaj* PDF in the Hospital Simulator (`https://hospital-simulator-one.vercel.app/`).
2. **AI Extraction & Clinical Review (Main Portal):**  
   E-Ubat automatically reads the PDF and organizes the patient's diagnosis, medicines (`OD`/`BD`/`TDS`, meal instructions, 24-hour schedule times), and `TCA` / pharmacy refill dates across 4 authenticated portal views:
   * **Metrik (`/dashboard`):** Overall adherence metrics, active alerts, and clinical summary.
   * **Pesakit (`/patients`):** Read-only patient registry, multi-year clinical transcript, and unique **MRN Telegram QR code** modal.
   * **Pemantauan (`/monitoring`):** Per-patient adherence progress, grouped & filterable Telegram chat/triage logs, and individual **`Hantar Peringatan (Demo)`** triggers.
   * **Temujanji (`/appointments`):** `PHARMACY_REFILL` (MyUBAT) and `DOCTOR_TCA` schedule tracking, fasting alerts, arrival status, and one-click Telegram appointment reminders.
3. **One-Scan Telegram Pairing (Nurse / Caregiver):**  
   During discharge counselling, the nurse opens the patient's transcript modal on the **Pesakit** page and lets the patient (or caregiver) scan the unique **MRN QR code** (`https://t.me/eubat_bot?start=<MRN>`). Their Telegram chat is immediately linked to that exact patient profile.
4. **Daily Reminders, Safe Check-in & AI Triage (Patient on Telegram):**  
   * **Scheduled Reminders (Malaysia Time, `Asia/Kuala_Lumpur`):** At each prescribed hour, the patient receives **one combined Telegram message** listing all due medicines with an individual **`Dah makan: <Ubat>`** button for each medication.
   * **Two-Step Confirmation:** Once **`Dah makan`** is tapped, the remaining pill count (`remaining_pills`) updates automatically and the **`Ada kesan sampingan`** button unlocks so side effects are only reported after taking medicine.
   * **Real-Time AI Triage:** Any free-text message (mild dizziness, missed-dose questions, appointment reschedule requests, or emergencies like chest pain) is triaged in Bahasa Melayu by **`ilmu-mini-v3.3`** and logged under that patient on the **Pemantauan** page.
   * **Appointment Arrival Check-in:** Appointment reminders include a **`Sudah sampai hospital`** button to notify clinic staff upon arrival.

---

## End-to-End Architecture: Simulator System → Production System

Because live Ministry of Health (KKM) Hospital Information Systems (HIS) operate inside restricted hospital networks, E-Ubat separates **Hospital Discharge Simulation** (external simulator app) from the **Actual Clinical & Patient Production System**:

```text
┌─────────────────────────────────────┐        ┌──────────────────────────────────────────┐
│   1. HOSPITAL HIS SIMULATOR         │        │   2. ACTUAL PRODUCTION SYSTEM            │
│   (External Simulator on Vercel)    │        │   (frontend/ + EC2 + RDS + S3 + Telegram) │
│                                     │        │                                          │
│  • Simulates KKM Hospital Discharge │  POST  │  • AWS Cognito JWT Auth                  │
│  • Generates / Uploads Discharge    │ ─────▶ │  • Express API + Private S3 PDF Vault    │
│    PDF (Diagnosis, Meds, TCA Date)  │  /api  │  • Hermes Python OCR + APScheduler Cron  │
│  • Dispatches via Authenticated     │        │  • YTL ILMU Vision v1.3 & Mini v3.3      │
│    Webhook / API Key                │        │  • Main Portal Unique MRN QR + Telegram  │
└─────────────────────────────────────┘        └──────────────────────────────────────────┘
```

### Cloud Infrastructure & AWS Topology
<img width="680" alt="E-Ubat Cloud System Architecture" src="https://github.com/user-attachments/assets/40a79d70-40b2-487a-8da6-ebed1ac592b7" />

### Runtime Data & AI Pipeline
<img width="680" alt="E-Ubat Runtime Architecture and AI Pipeline" src="https://github.com/user-attachments/assets/66d3fb80-207b-43bb-92d6-edfd07516356" />

### Technical Data Pipeline

1. **Simulated Discharge Dispatch:** The Hospital HIS Simulator sends the discharge PDF (`multipart/form-data` field `file`) to `POST /api/his/discharge-pdf` (or structured JSON to `POST /api/his/discharge`) authenticated via `HIS_WEBHOOK_API_KEY`.
2. **HTTPS Rewrite Proxy (`Vercel` → `AWS EC2`):** `frontend/vercel.json` rewrites `/api/:path*` requests over HTTPS to the AWS EC2 backend (`56.70.68.144:3000`), avoiding Mixed Content and CORS issues without exposing internal services.
3. **Private S3 Archival (`Container 1: backend`):** The Express API validates **AWS Cognito JWT** (staff routes) or `HIS_WEBHOOK_API_KEY` (HIS routes), uploads the raw PDF to the private **Amazon S3** bucket (`s3-eubat-filestorage` in `ap-southeast-5`), and inserts a `PENDING` tracking row into `documents` in **AWS RDS PostgreSQL** (`medireminder`).
4. **Sovereign Multimodal OCR (`Container 2: hermes` + `YTL ILMU Vision`):** `backend` forwards the PDF to `hermes` (`POST /parse-pdf`), which converts pages via PyMuPDF and calls **`ilmu-vision-v1.3`** to extract structured diagnosis, prescriptions, and `TCA` dates. Both `hermes` and `backend` normalize all extracted `schedule_times` (including AM/PM formats) into 24-hour `HH:MM` strings, save the clinical records to RDS, mark `documents` as `DONE`, and return **`201 Created`**.
5. **Automated Cron & Telegram Triage (`APScheduler` + `YTL ILMU Mini`):** `hermes` runs an `APScheduler` job every minute in **`Asia/Kuala_Lumpur`** timezone, querying active prescriptions whose `schedule_times` match the current `HH:MM` and sending grouped Telegram reminders via `python-telegram-bot`. Free-text replies are triaged by **`ilmu-mini-v3.3`** and written to `interaction_logs` for the **Pemantauan** page.

---

## YTL ILMU AI Models & Infrastructure Stack

| Layer | Technology / Service | Role in E-Ubat |
| :--- | :--- | :--- |
| **Multimodal OCR AI** | **YTL ILMU (`ilmu-vision-v1.3`)** | Parses KKM hospital discharge PDFs/slips into structured diagnosis, dosage (`OD`/`BD`/`TDS`), and `TCA` appointment JSON. |
| **Conversational & Triage AI** | **YTL ILMU (`ilmu-mini-v3.3`)** | Powers fast Bahasa Melayu Telegram bot consultations, medication Q&A, and real-time side-effect / emergency triage alerts. |
| **Agentic Development** | **ILMUcode (`ilmu-v3.1`) & Google Antigravity (Gemini)** | Used during Build Week (1–8 Dec 2026) for code generation, debugging, and API integration. |
| **Frontend Hosting** | **Vercel** (`frontend/` + external Simulator) | Hosts the Main Caregiver/Nurse Portal over HTTPS and proxies `/api/*` to EC2. |
| **Authentication** | **AWS Cognito** | Manages nurse/caregiver sign-in and issues JWTs validated by the Express backend (`requireCognitoAuth`). |
| **Compute & Orchestration** | **AWS EC2 (`ap-southeast-5`)** | Runs Docker Compose orchestrating Container 1 (`ilmu-backend` `:3000`) and Container 2 (`ilmu-hermes` `:8000` internal). |
| **Database & File Storage** | **AWS RDS PostgreSQL** & **Amazon S3** | Stores relational patient/prescription schedules (`medireminder`) and private discharge PDFs (`s3-eubat-filestorage`) in `ap-southeast-5`. |
| **Patient Interface** | **Telegram Bot API (`python-telegram-bot`)** | Binds patients via unique MRN QR deep-links (`?start=<MRN>`) and delivers scheduled pill & `TCA` reminders. |

---

## Repository Structure

```text
YTLxILMU-Hackaton-December2026/
├── backend/              # Container 1: Node.js + Express REST API, Cognito JWT middleware, S3 & RDS integration
├── hermes/               # Container 2: Python FastAPI, YTL ILMU Vision/Mini client, APScheduler cron & Telegram Bot
├── frontend/             # Actual System UI: React + Vite Staff Portal + Unique MRN QR Onboarding (Vercel)
├── nginx/                # Reverse proxy configuration for production routing
├── docker-compose.yml    # Multi-container orchestration for EC2 deployment
└── README.md             # System architecture, usage guide, setup, compliance & attributions
```

*(Note: The Hospital HIS Simulator UI is maintained in a separate repository and deployed at `https://hospital-simulator-one.vercel.app/`.)*

---

## Local & Production Setup

### 1. Prerequisites
* Node.js 20+ & Python 3.12+
* Docker & Docker Compose
* YTL ILMU API Key (`https://console.ilmu.ai`)
* AWS Account with RDS PostgreSQL (`ap-southeast-5`), S3 bucket (`ap-southeast-5`), and Cognito User Pool
* Telegram Bot Token from `@BotFather`

### 2. Environment Configuration
Sensitive credentials and local configs (`.env`, `.continue/`, `*.pem`) are excluded via `.gitignore`. Create `.env` files in `backend/` and `hermes/`:

```env
# YTL ILMU Sovereign AI (hermes/.env)
ILMU_API_BASE_URL=https://api.ilmu.ai/anthropic
ILMU_API_KEY=your_ilmu_api_key
ILMU_VISION_MODEL=ilmu-vision-v1.3
ILMU_CHAT_MODEL=ilmu-mini-v3.3

# AWS Infrastructure (backend/.env & hermes/.env)
AWS_REGION=ap-southeast-5
DATABASE_URL=postgresql://user:password@your-rds-endpoint:5432/medireminder?sslmode=require
DB_SSL=true
S3_BUCKET_NAME=s3-eubat-filestorage
COGNITO_USER_POOL_ID=us-east-2_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx

# Telegram & HIS Simulator Webhook
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
TELEGRAM_BOT_USERNAME=eubat_bot
HIS_WEBHOOK_API_KEY=your_shared_simulator_secret
HERMES_URL=http://hermes:8000
```

### 3. Run with Docker Compose (Backend + Hermes)
```bash
docker compose up --build -d
```

### 4. Run Frontend Locally
```bash
cd frontend && npm install && npm run dev
```

---

## Hackathon Compliance, Real User Privacy & Attributions

In accordance with the **ILMUcode: Jom Bina Hackathon Terms and Conditions**:
1. **Build Week Provenance & External Tools Disclaimer (Sections 8.2 & 8.3):**
   * All application code in this repository was engineered during the official Build Week (**1–8 December 2026**) with intact Git commit history.
   * **Development AI Disclosure:** Development was primarily powered by **YTL ILMU (`ILMUcode` / `ilmu-v3.1`)**, with secondary IDE/agentic coding assistance from **Google Antigravity (Gemini)**, **Visual Studio Code**, and the **Continue** extension. All external open-source libraries and public reference conventions are credited below.
2. **Real User Validation, Clinical Consent & Malaysian PDPA 2010 Compliance (Sections 8.1, 16 & 19):**
   * **Informed Consent (Hospital Cyberjaya Clinicians):** Explicit prior agreement and informed consent were obtained from the participating **Medical Officer (Doctor)** and **Medical Assistant (MA)** from **Hospital Cyberjaya** before conducting system validation and recording proof-of-use demonstration videos.
   * **100% Synthetic Patient Data:** All hospital discharge PDFs, patient names, NRIC numbers, and clinical records displayed in this repository, live demo, and simulator are **100% synthetic and anonymized**, no real personal health information (PHI) or live Hospital Cyberjaya HIS credentials/data are stored or exposed.
3. **Credits & Third-Party Components (Section 9.4):**
   * **AI Platform & Runtime Models:** YTL AI Labs (`ILMUcode`, `ilmu-v3.1`, `ilmu-vision-v1.3`, `ilmu-mini-v3.3`)
   * **Development Tools (External Assistance):** Google Antigravity (Gemini), Visual Studio Code, Continue extension
   * **Cloud & Hosting:** Amazon Web Services (EC2, RDS PostgreSQL, S3, Cognito) & Vercel
   * **Messaging:** Telegram Bot API (`python-telegram-bot`)
   * **Open-Source Frameworks & Libraries:** React, Vite, Node.js, Express, `pg`, FastAPI, PyMuPDF, APScheduler, `psycopg`, Docker
   * **Development Tools (External Assistance):** Google Antigravity (Gemini), Visual Studio Code, Continue extension
   * **Domain Reference:** Public Ministry of Health Malaysia (KKM) / NPRA standard medication dosage notation conventions (`OD`, `BD`, `TDS`, `TCA`)
