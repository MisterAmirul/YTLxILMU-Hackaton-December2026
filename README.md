# E-Ubat (Team x314) — Paperless Hospital Discharge & AI Medication Companion

> **Built for the YTL AI Labs — ILMUcode: Jom Bina Hackathon (1–8 December 2026)**  
> **Malaysian Data Residency (`ap-southeast-5` + YTL ILMU Sovereign AI)**

**E-Ubat** bridges the post-discharge care gap for elderly patients and caregivers in Malaysia. It converts complex hospital discharge summaries (*Ringkasan Discaj* — containing diagnosis, `OD`/`BD`/`TDS` prescriptions, and `TCA` follow-up appointments) into automated, one-tap **Bahasa Melayu Telegram reminders** and **real-time AI symptom triage** powered by **YTL ILMU**.

---

## Live Links & Hackathon Submission Artifacts

* **Live Caregiver & Nurse Portal (`frontend/`):** https://yt-lx-ilmu-hackaton-december2026.vercel.app/
* **Live Hospital HIS Simulator (`web-his/`):** https://hospital-simulator-one.vercel.app/
* **Demo Video (Max 2 Minutes):** https://your-video-link-here
* **GitHub Repository:** [https://github.com/MisterAmirul/YTLxILMU-hackaton2026](https://github.com/MisterAmirul/YTLxILMU-Hackaton-December2026/tree/main)

---

## Problem Statement & Solution

* **The Problem:** Elderly patients discharged from Malaysian public hospitals frequently struggle with tiny-print discharge slips, English medical abbreviations (`OD`, `BD`, `TDS`, `TCA`), and multi-drug schedules—leading to missed doses, accidental double-dosing, missed specialist follow-ups, and unmonitored side effects.
* **The Solution:** E-Ubat ingests digital hospital discharge PDFs, uses **YTL ILMU Vision** to extract structured medication and appointment schedules, and automatically dispatches interactive Bahasa Melayu reminders via **Telegram**—requiring zero new app installations for elderly patients while giving nurses and caregivers live adherence visibility.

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
│    Webhook / API Key                │        │  • Caregiver Dashboard + Telegram Bot    │
└─────────────────────────────────────┘        └──────────────────────────────────────────┘


---

## Visualization on Backend Architecture

Highlighting AWS Architecture(highlight this one)
<img width="1200" height="1200" alt="6100624530414966092" src="https://github.com/user-attachments/assets/40a79d70-40b2-487a-8da6-ebed1ac592b7" />
</ br>
Highlighting Runtime Pipeline
<img width="1200" height="1200" alt="6100624530414966093" src="https://github.com/user-attachments/assets/66d3fb80-207b-43bb-92d6-edfd07516356" />


