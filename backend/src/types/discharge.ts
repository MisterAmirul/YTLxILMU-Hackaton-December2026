export interface PatientBlock {
  mrn: string;
  full_name: string;
  synthetic_ic?: string;
  preferred_language?: 'ms' | 'en';
  caregiver_name?: string;
  caregiver_phone?: string;
}

export interface EncounterBlock {
  department: string;
  doctor_name: string;
  diagnosis: string;
}

export interface MedicationBlock {
  reg_no?: string;
  mdc_code?: string;
  product_name: string;
  generic_name?: string;
  dose_per_intake: string;
  frequency_per_day?: number;
  meal_instruction?: string;
  schedule_times?: string[];
  duration_days?: number;
  total_pills_dispensed?: number;
}

export interface AppointmentsBlock {
  farmasi_refill_date?: string;
  doctor_tca_date?: string;
  fasting_required?: boolean;
  doctor_remarks?: string;
}

export interface DischargePayload {
  hospital_source?: string;
  discharge_timestamp?: string;
  patient: PatientBlock;
  encounter: EncounterBlock;
  medications: MedicationBlock[];
  appointments?: AppointmentsBlock;
}

