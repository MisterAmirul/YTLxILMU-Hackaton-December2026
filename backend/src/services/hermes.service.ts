import { env } from '../config/env';
import type { DischargePayload } from '../types/discharge';

export async function notifyPatientSynced(
  patientId: string,
  mrn: string
): Promise<void> {
  if (!env.hermesUrl) return;

  try {
    const res = await fetch(`${env.hermesUrl}/sync-patient`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, mrn }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn(`Hermes /sync-patient returned ${res.status}`);
    }
  } catch (err) {
    console.warn('Hermes /sync-patient unreachable (continuing):', (err as Error).message);
  }
}

export async function requestPdfOcr(
  fileBuffer: Buffer,
  fileName: string,
  s3Bucket: string,
  s3Key: string
): Promise<DischargePayload> {
  if (!env.hermesUrl) {
    throw new Error('HERMES_URL is not configured');
  }

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(fileBuffer)], { type: 'application/pdf' });
  formData.append('file', blob, fileName);
  formData.append('s3_bucket', s3Bucket);
  formData.append('s3_key', s3Key);

  const res = await fetch(`${env.hermesUrl}/parse-pdf`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Hermes /parse-pdf failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as DischargePayload;
}

export async function triggerAppointmentReminder(
  appointmentId: string,
  patientId: string
): Promise<void> {
  if (!env.hermesUrl) return;

  try {
    await fetch(`${env.hermesUrl}/remind-appointment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appointmentId, patientId }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.warn('Hermes /remind-appointment unreachable:', (err as Error).message);
  }
}

export async function triggerRemindersNow(mrn?: string): Promise<{ sentCount: number }> {
  if (!env.hermesUrl) {
    throw new Error('HERMES_URL is not configured');
  }

  const url = mrn
    ? `${env.hermesUrl}/cron/trigger-now?mrn=${encodeURIComponent(mrn)}`
    : `${env.hermesUrl}/cron/trigger-now`;

  const res = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(10000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Hermes /cron/trigger-now failed (${res.status}): ${errText}`);
  }

  return (await res.json()) as { sentCount: number };
}

