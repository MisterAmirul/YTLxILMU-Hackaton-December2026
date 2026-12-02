export type Gender = 'Male' | 'Female' | 'Other';
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type AppointmentStatus = 'Confirmed' | 'Pending' | 'Completed' | 'Cancelled';
export type AppointmentType = 'PHARMACY_REFILL' | 'DOCTOR_TCA';

export interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  regNo?: string;
  mdcCode?: string;
  genericName?: string;
  mealInstruction?: string;
  scheduleTimes?: string[];
  durationDays?: number;
  totalPillsDispensed?: number;
  remainingPills?: number;
}

export interface SideEffectReport {
  id: string;
  patientId: string;
  patientName: string;
  medicationName: string;
  symptom: string;
  severity: RiskLevel;
  aiTriageSummary?: string;
  resolved?: boolean;
  reportedAt: string;
}

export interface DischargeHistoryEntry {
  id: string;
  year: string;
  dischargeDate: string;
  hospitalSource?: string;
  department: string;
  doctorName: string;
  diagnosis: string;
  medications: Medication[];
  farmasiRefillDate?: string;
  doctorTcaDate?: string;
  doctorRemarks?: string;
}

export interface Patient {
  id: string;
  mrn: string; // Medical Record Number
  fullName: string;
  syntheticIc?: string;
  age?: number;
  gender?: Gender;
  phone?: string;
  preferredLanguage?: 'ms' | 'en';
  caregiverName?: string;
  caregiverPhone?: string;
  telegramUsername?: string;
  telegramBotConnected: boolean;
  telegramQrUrl?: string;
  hospitalSource?: string;
  department?: string;
  doctorName?: string;
  diagnosis: string;
  dischargeTimestamp?: string;
  farmasiRefillDate?: string;
  doctorTcaDate?: string;
  fastingRequired?: boolean;
  doctorRemarks?: string;
  medications: Medication[];
  history?: DischargeHistoryEntry[];
  registeredAt: string;
  adherenceRate?: number;
  takenCount?: number;
  totalReminders?: number;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  mrn: string;
  appointmentType?: AppointmentType;
  dateTime: string;
  department: string;
  status: AppointmentStatus;
  fastingRequired?: boolean;
  primaryComplaint: string;
  doctorRemarks?: string;
  progressNotes?: string;
  arrivedAt?: string;
  notes?: string;
}

export interface MonitoringLog {
  id: string;
  patientId: string;
  patientName: string;
  mrn: string;
  eventType: 'MED_REMINDER' | 'SIDE_EFFECT' | 'EMERGENCY' | 'APPOINTMENT_ARRIVAL';
  status: 'SENT' | 'TAKEN' | 'MISSED' | 'ARRIVED' | 'ALERT' | 'RESOLVED';
  medicationName?: string;
  patientReply: string;
  aiTriageSummary?: string;
  severity?: RiskLevel;
  createdAt: string;
}
