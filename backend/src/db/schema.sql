

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Patients (from mock hospital system   JSON/PDF discharge or fallback intake)
CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mrn VARCHAR(64) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  synthetic_ic VARCHAR(32),
  age INTEGER,
  gender VARCHAR(16),
  phone VARCHAR(32),
  preferred_language VARCHAR(8) NOT NULL DEFAULT 'ms',
  caregiver_name VARCHAR(255),
  caregiver_phone VARCHAR(32),
  telegram_username VARCHAR(64),
  telegram_chat_id VARCHAR(64) UNIQUE,
  telegram_bot_connected BOOLEAN NOT NULL DEFAULT FALSE,
  hospital_source VARCHAR(255),
  department VARCHAR(255),
  doctor_name VARCHAR(255),
  diagnosis TEXT,
  discharge_timestamp TIMESTAMPTZ,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Clinical Encounters / Discharges (powers multi-year Patient Transcript)
CREATE TABLE IF NOT EXISTS encounters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  hospital_source VARCHAR(255),
  department VARCHAR(255),
  doctor_name VARCHAR(255),
  diagnosis TEXT NOT NULL,
  discharge_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  farmasi_refill_date DATE,
  doctor_tca_date DATE,
  fasting_required BOOLEAN NOT NULL DEFAULT FALSE,
  doctor_remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. KKM / NPRA Open-Source Medicine Reference
CREATE TABLE IF NOT EXISTS kkm_medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reg_no VARCHAR(64) UNIQUE NOT NULL,
  mdc_code VARCHAR(64),
  product_name VARCHAR(255) NOT NULL,
  generic_name VARCHAR(255),
  dosage_form VARCHAR(128),
  strength VARCHAR(128),
  common_side_effects TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Prescribed Medications & Meal-Time Schedules (per patient & encounter)
CREATE TABLE IF NOT EXISTS prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  encounter_id UUID REFERENCES encounters(id) ON DELETE CASCADE,
  kkm_medicine_id UUID REFERENCES kkm_medicines(id) ON DELETE SET NULL,
  reg_no VARCHAR(64),
  mdc_code VARCHAR(64),
  product_name VARCHAR(255) NOT NULL,
  generic_name VARCHAR(255),
  dose_per_intake VARCHAR(64) NOT NULL,
  frequency_per_day INTEGER NOT NULL DEFAULT 1,
  meal_instruction VARCHAR(128),
  schedule_times JSONB NOT NULL DEFAULT '["08:00"]'::jsonb,
  duration_days INTEGER DEFAULT 30,
  total_pills_dispensed INTEGER DEFAULT 30,
  remaining_pills INTEGER DEFAULT 30,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Dual Follow-Up Appointments (Pharmacy Refill & Doctor TCA)
CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  encounter_id UUID REFERENCES encounters(id) ON DELETE SET NULL,
  appointment_type VARCHAR(32) NOT NULL DEFAULT 'DOCTOR_TCA', -- 'PHARMACY_REFILL' | 'DOCTOR_TCA'
  department VARCHAR(255),
  scheduled_at TIMESTAMPTZ NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'Confirmed', -- 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled'
  fasting_required BOOLEAN NOT NULL DEFAULT FALSE,
  primary_complaint TEXT,
  doctor_remarks TEXT,
  progress_notes TEXT,
  arrived_at TIMESTAMPTZ,
  reminded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Uploaded Discharge PDFs (Amazon S3 + ILMU Vision OCR)
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
  s3_bucket VARCHAR(255) NOT NULL,
  s3_key VARCHAR(512) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  ocr_status VARCHAR(32) NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'DONE' | 'FAILED'
  extracted_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Interaction Logs (Telegram reminders, "Dah makan ubat", arrivals & ILMU triage)
CREATE TABLE IF NOT EXISTS interaction_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  prescription_id UUID REFERENCES prescriptions(id) ON DELETE SET NULL,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  event_type VARCHAR(32) NOT NULL, -- 'MED_REMINDER' | 'SIDE_EFFECT' | 'EMERGENCY' | 'APPOINTMENT_ARRIVAL'
  status VARCHAR(32) NOT NULL DEFAULT 'SENT', -- 'SENT' | 'TAKEN' | 'MISSED' | 'ARRIVED' | 'ALERT' | 'RESOLVED'
  medication_name VARCHAR(255),
  patient_reply TEXT,
  ai_triage_summary TEXT,
  severity VARCHAR(16) DEFAULT 'Low', -- 'Low' | 'Medium' | 'High' | 'Critical'
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Helpful indexes for dashboard & Hermes cron queries
CREATE INDEX IF NOT EXISTS idx_patients_mrn ON patients(mrn);
CREATE INDEX IF NOT EXISTS idx_encounters_patient_date ON encounters(patient_id, discharge_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_active ON prescriptions(patient_id, active);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_date ON appointments(patient_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_logs_patient_created ON interaction_logs(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_logs_type_severity ON interaction_logs(event_type, severity);
