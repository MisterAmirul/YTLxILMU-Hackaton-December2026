# E-Ubat (Team x314) — Paperless Hospital Discharge & AI Medication Companion

> **Built for the YTL AI Labs — ILMUcode: Jom Bina Hackathon (1–8 December 2026)**  
> **Malaysian Data Residency (`ap-southeast-5` + YTL ILMU Sovereign AI)**

**E-Ubat** bridges the post-discharge care gap for elderly patients and caregivers in Malaysia. It converts complex hospital discharge summaries (*Ringkasan Discaj* — containing diagnosis, `OD`/`BD`/`TDS` prescriptions, and `TCA` follow-up appointments) into automated, one-tap **Bahasa Melayu Telegram reminders** and **real-time AI symptom triage** powered by **YTL ILMU**.

---

## Live Links & Hackathon Submission Artifacts

* **Live Caregiver & Nurse Portal (`Main`):** https://yt-lx-ilmu-hackaton-december2026.vercel.app/
* **Live Hospital HIS Simulator (`Simulator`):** https://hospital-simulator-one.vercel.app/
* **Demo Video (Max 2 Minutes):** *[Replace with your YouTube / Loom / Google Drive Link]*
* **GitHub Repository:** https://github.com/MisterAmirul/YTLxILMU-Hackaton-December2026

---

## Problem Statement & Solution

* **The Problem:** Elderly patients discharged from Malaysian public hospitals frequently struggle with tiny-print discharge slips, English medical abbreviations (`OD`, `BD`, `TDS`, `TCA`), and multi-drug schedules—leading to missed doses, accidental double-dosing, missed specialist follow-ups, and unmonitored side effects.
* **The Solution:** E-Ubat ingests digital hospital discharge PDFs, uses **YTL ILMU Vision** to extract structured medication and appointment schedules, and generates a **unique patient-bound Telegram QR code** inside the Main E-Ubat Portal. At discharge, the nurse or caregiver simply lets the patient (or caregiver) scan that QR code to bind their Telegram account—unlocking automated Bahasa Melayu pill/`TCA` reminders and real-time AI triage with zero new app installations.

---

## End-to-End Architecture: Simulator System → Production System

Because live Ministry of Health (KKM) Hospital Information Systems (HIS) operate inside restricted hospital networks, E-Ubat separates **Hospital Discharge Simulation** from the **Actual Clinical & Patient Production System**:

```text
┌─────────────────────────────────────┐        ┌──────────────────────────────────────────┐
│   1. HOSPITAL HIS SIMULATOR         │        │   2. ACTUAL PRODUCTION SYSTEM            │
│   (web-his/ on Vercel HTTPS)        │        │   (frontend/ + EC2 + RDS + S3 + Telegram) │
│                                     │        │                                          │
│  • Simulates KKM Hospital Discharge │  POST  │  • AWS Cognito JWT Auth                  │
│  • Generates / Uploads Discharge    │ ─────▶ │  • Express API + Private S3 PDF Vault    │
│    PDF (Diagnosis, Meds, TCA Date)  │  /api  │  • Hermes Python OCR + APScheduler Cron  │
│  • Dispatches via Authenticated     │        │  • YTL ILMU Vision v1.3 & Mini v3.3      │
│    Webhook / API Key                │        │  • Main Portal Unique MRN QR + Telegram  │
└─────────────────────────────────────┘        └──────────────────────────────────────────┘
```

---

## Visualization on Backend Architecture

### Cloud Infrastructure & AWS Topology
<img width="680" alt="E-Ubat Cloud System Architecture" src="https://github.com/user-attachments/assets/40a79d70-40b2-487a-8da6-ebed1ac592b7" />

### Runtime Data & AI Pipeline
<img width="680" alt="E-Ubat Runtime Architecture and AI Pipeline" src="https://github.com/user-attachments/assets/66d3fb80-207b-43bb-92d6-edfd07516356" />

---

## How Data Flows From Simulator to Live System

1. **Simulated Hospital Discharge (https://hospital-simulator-one.vercel.app/):** A clinician or operator uses the Hospital HIS Simulator portal to issue a paperless discharge summary PDF (or structured payload) containing patient name, MRN, diagnosis, dosage frequencies (`OD`/`BD`/`TDS`), meal timing (*sebelum/selepas makan*), and follow-up `TCA` clinic dates.
2. **HTTPS Rewrite Proxy (`Vercel` → `AWS EC2`):** Both Vercel frontends route `/api/*` requests through a server-side Vercel rewrite proxy to our static AWS EC2 Elastic IP in Kuala Lumpur (`ap-southeast-5`), preventing Mixed Content and CORS issues without exposing internal container ports.
3. **Asynchronous Ingestion (`Container 1: backend`):** The Node.js/Express API verifies authentication (**AWS Cognito JWT** / `HIS_WEBHOOK_API_KEY`), stores the raw PDF securely in a private **Amazon S3** bucket (`x314-eubat-realsystem`), creates a `PENDING` job record in **AWS RDS PostgreSQL** (`medireminder`), and triggers the AI worker asynchronously (`202 Accepted`) to avoid serverless proxy timeouts.
4. **Sovereign Multimodal Extraction (`Container 2: hermes` + `YTL ILMU Vision`):** Our Python FastAPI service (`hermes`) pulls the PDF and sends it to **`ilmu-vision-v1.3`**, extracting structured JSON for medications, frequencies, pharmacy refill dates, and `TCA` doctor appointments into PostgreSQL.
5. **Unique Patient QR Code Pairing by Nurse or Caregiver (https://yt-lx-ilmu-hackaton-december2026.vercel.app/):** Once extracted, the patient's clinical transcript modal on the **Main E-Ubat Portal** (`Rekod Klinikal & Transkrip Pesakit`) displays a unique **Bot Hermes + ILMU Unik QR code** and deep-link (`https://t.me/eubat_bot?start=<MRN>`) tied specifically to that patient's MRN and records. During discharge counselling, the nurse or caregiver has the patient (or caregiver) scan this QR code with Telegram to bind their chat ID to that exact patient profile.
6. **Automated Cron Reminders & Clinical Triage (`APScheduler` + `YTL ILMU Mini`):** Once paired (*Bot Dipasangkan & Aktif*), `hermes` runs background cron jobs via `APScheduler` to send scheduled Bahasa Melayu reminders with one-tap inline buttons (*Sudah Makan* / *Tangguh*). Any free-text reply or side-effect report from the patient is triaged in real time by **`ilmu-mini-v3.3`** and logged back to the Caregiver & Nurse Portal.

---

## YTL ILMU AI Models & Infrastructure Stack

| Layer | Technology / Service | Role in E-Ubat |
| :--- | :--- | :--- |
| **Multimodal OCR AI** | **YTL ILMU (`ilmu-vision-v1.3`)** | Parses KKM hospital discharge PDFs/slips into structured diagnosis, dosage (`OD`/`BD`/`TDS`), and `TCA` appointment JSON. |
| **Conversational & Triage AI** | **YTL ILMU (`ilmu-mini-v3.3`)** | Powers natural Bahasa Melayu Telegram bot interactions, medication Q&A, and real-time side-effect triage alerts. |
| **Agentic Development** | **ILMUcode (`ilmu-glm-5.3-flash` / `ilmu-glm-5.3`)** | Used throughout Build Week (1–8 Dec 2026) for code generation, API integration, and debugging. |
| **Frontend Hosting** | **Vercel** (`frontend/` & `web-his/`) | Hosts the Main Caregiver/Nurse Portal (with unique MRN QR pairing) and Hospital HIS Simulator over HTTPS. |
| **Authentication** | **AWS Cognito** | Manages nurse/caregiver sign-in/sign-up and issues JWTs validated by the Express backend. |
| **Compute & Orchestration** | **AWS EC2 (`t3.small`, `ap-southeast-5`)** | Runs Docker Compose orchestrating Container 1 (`backend` `:3000`) and Container 2 (`hermes` `:8000` internal). |
| **Database & File Storage** | **AWS RDS PostgreSQL** & **Amazon S3** | Stores relational patient/prescription schedules (`medireminder`) and private discharge PDFs (`x314-eubat-realsystem`) in Malaysia. |
| **Patient Interface** | **Telegram Bot API** | Binds patients via unique MRN QR deep-links (`?start=<MRN>`) and delivers scheduled pill & `TCA` reminders. |

---

## Repository Structure

```text
YTLxILMU-Hackaton-December2026/
├── backend/              # Container 1: Node.js + Express REST API, Cognito JWT middleware, S3 & RDS integration
├── hermes/               # Container 2: Python FastAPI, YTL ILMU Vision/Mini client, APScheduler cron & Telegram Bot
├── frontend/             # Actual System UI: React + Vite Caregiver & Nurse Dashboard + Unique MRN QR Onboarding (Vercel)
├── web-his/              # Fake Simulator UI: React + Vite Hospital Cyberjaya Discharge Simulator (Vercel)
├── nginx/                # Reverse proxy configuration for production routing
├── docker-compose.yml    # Multi-container orchestration for EC2 deployment
└── README.md             # System architecture, setup guide, compliance & attributions
```

---

## Local & Production Setup

### 1. Prerequisites
* Node.js 20+ & Python 3.11+
* Docker & Docker Compose
* YTL ILMU API Key (`https://console.ilmu.ai`)
* AWS Account (`ap-southeast-5` Malaysia) with RDS PostgreSQL, S3 bucket, and Cognito User Pool
* Telegram Bot Token from `@BotFather`

### 2. Environment Configuration
Sensitive credentials and local IDE configs (`.env`, `.continue/`, `*.pem`) are excluded via `.gitignore`. Create `.env` files in `backend/` and `hermes/` using the required keys:

```env
# YTL ILMU Sovereign AI
ILMU_API_BASE=[https://api.ilmu.ai/v1](https://api.ilmu.ai/v1)
ILMU_API_KEY=your_ilmu_api_key

# AWS Infrastructure (ap-southeast-5)
AWS_REGION=ap-southeast-5
DATABASE_URL=postgresql://user:password@your-rds-endpoint:5432/medireminder
S3_BUCKET_NAME=x314-eubat-realsystem
COGNITO_USER_POOL_ID=ap-southeast-5_xxxxxxxxx
COGNITO_CLIENT_ID=xxxxxxxxxxxxxxxxxxxxxxxxxx

# Telegram & HIS Simulator Webhook
TELEGRAM_BOT_TOKEN=your_telegram_bot_token
HIS_WEBHOOK_API_KEY=your_shared_simulator_secret
```

### 3. Run with Docker Compose (Backend + Hermes)
```bash
docker compose up --build -d
```

### 4. Run Frontends Locally
```bash
# Caregiver & Nurse Portal (Actual System)
cd frontend && npm install && npm run dev

# Hospital HIS Simulator (Fake Discharge Source)
cd web-his && npm install && npm run dev
```

---

## Hackathon Compliance, Real User Privacy & Attributions

In accordance with the **ILMUcode: Jom Bina Hackathon Terms and Conditions**:
1. **Build Week Provenance (Sections 8.2 & 8.3):** All application code in this repository was engineered during the official Build Week (**1–8 December 2026**) using **ILMUcode** with intact Git commit history.
2. **Real User Validation & Malaysian PDPA 2010 Compliance (Sections 8.1, 16 & 19):**
   * Informed consent was obtained from our Real User prior to testing and recording proof-of-use artifacts.
   * All hospital discharge PDFs, patient names, NRIC numbers, and clinical records displayed in this repository, live demo, and simulator are **100% synthetic and anonymized**—no real personal health information (PHI) or sensitive personal data is stored or exposed publicly.
3. **Credits & Third-Party Components (Section 9.4):**
   * **AI Platform & Models:** YTL AI Labs (`ILMUcode`, `ilmu-vision-v1.3`, `ilmu-mini-v3.3`, `ilmu-glm-5.3-flash`)
   * **Cloud & Hosting:** Amazon Web Services (EC2, RDS PostgreSQL, S3, Cognito) & Vercel
   * **Messaging:** Telegram Bot API (`python-telegram-bot`)
   * **Open-Source Frameworks & Libraries:** React, Vite, Tailwind CSS, Node.js, Express, FastAPI, APScheduler, SQLAlchemy / Psycopg, Docker
   * **Development Tools:** Visual Studio Code, Continue extension, and Google Antigravity (secondary IDE assistance)
   * **Domain Reference:** Public Ministry of Health Malaysia (KKM) / NPRA standard medication dosage notation conventions (`OD`, `BD`, `TDS`, `TCA`)
