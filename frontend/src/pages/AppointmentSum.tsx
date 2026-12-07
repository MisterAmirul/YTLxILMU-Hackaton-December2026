import React, { useState } from 'react';
import Button from '../components/button';
import AppHeader from '../components/AppHeader';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { MOCK_APPOINTMENTS } from '../data/mockData';
import type { Appointment, AppointmentType } from '../types/patient';

const STATUS_TEXT: Record<string, string> = {
  Completed: 'Selesai',
  Confirmed: 'Disahkan',
  Pending: 'Menunggu',
  Cancelled: 'Dibatalkan',
};

export const AppointmentSum: React.FC = () => {
  const [appointments, setAppointments] = useState<Appointment[]>(MOCK_APPOINTMENTS);
  const [nameFilter, setNameFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | AppointmentType>('ALL');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadAppointments = async () => {
    try {
      const data = await apiFetch<Appointment[]>('/api/appointments');
      if (Array.isArray(data)) setAppointments(data);
    } catch {
      // keep mock data when backend is offline
    }
  };

  useAutoRefresh(loadAppointments, 5000);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleMarkCompleted = async (apt: Appointment) => {
    try {
      await apiFetch(`/api/appointments/${apt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'Completed' }),
      });
    } catch {
      // offline preview
    }

    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? { ...a, status: 'Completed' } : a))
    );
    showToast(`${apt.patientName} (${apt.mrn}) telah ditanda sebagai Selesai.`);
  };

  const handleMarkArrived = async (apt: Appointment) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    try {
      await apiFetch(`/api/appointments/${apt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ arrivedAt: now, status: 'Confirmed' }),
      });
    } catch {
      // offline preview
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? { ...a, arrivedAt: now, status: 'Confirmed' } : a))
    );
    showToast(`${apt.patientName} telah ditanda sebagai tiba.`);
  };

  const handleTriggerReminder = async (apt: Appointment) => {
    try {
      await apiFetch(`/api/appointments/${apt.id}/remind`, { method: 'POST' });
    } catch {
      // offline preview
    }
    showToast(`Peringatan Telegram diatur untuk ${apt.patientName} (${apt.mrn}).`);
  };

  const uniqueYears = Array.from(
    new Set(
      appointments
        .map((a) => a.dateTime.match(/\b(20\d{2})\b/)?.[1])
        .filter((y): y is string => Boolean(y))
    )
  ).sort((a, b) => b.localeCompare(a));

  const filteredAppointments = appointments.filter((apt) => {
    const matchesName =
      !nameFilter.trim() ||
      apt.patientName.toLowerCase().includes(nameFilter.toLowerCase()) ||
      apt.mrn.toLowerCase().includes(nameFilter.toLowerCase());
    const matchesYear = yearFilter === 'ALL' || apt.dateTime.includes(yearFilter);
    const matchesType = typeFilter === 'ALL' || apt.appointmentType === typeFilter;
    return matchesName && matchesYear && matchesType;
  });

  const arrivedCount = appointments.filter((a) => Boolean(a.arrivedAt)).length;
  const fastingCount = appointments.filter((a) => a.fastingRequired && a.status !== 'Completed').length;

  return (
    <div style={styles.page}>
      <AppHeader />

      <main style={styles.container}>
        <div style={styles.pageHeader}>
          <div>
            <h1 style={styles.title}>Barisan Klinik & Jadual Susulan</h1>
            <p style={styles.subtitle}>
              Barisan operasi untuk lawatan Isi Semula Farmasi & TCA Doktor — jejak ketibaan hospital melalui Telegram, amaran puasa, dan hantar peringatan.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#0f766e', backgroundColor: '#f0fdfa', border: '1px solid #99f6e4', padding: '5px 10px', borderRadius: '999px' }}>
              Auto-kemaskini 5s
            </span>
            <Button variant="secondary" onClick={loadAppointments}>
              Segar Semula Barisan
            </Button>
          </div>
        </div>

        {toastMsg && <div style={styles.toast}>{toastMsg}</div>}

        {/* Quick Operational Summary */}
        <div style={styles.summaryRow}>
          <div style={styles.summaryChip}>
            <strong>{appointments.length}</strong> Jumlah Lawatan
          </div>
          <div style={{ ...styles.summaryChip, backgroundColor: '#ecfdf5', color: '#065f46', borderColor: '#a7f3d0' }}>
            <strong>{arrivedCount}</strong> Telah Tiba di Hospital
          </div>
          <div style={{ ...styles.summaryChip, backgroundColor: '#fef3c7', color: '#92400e', borderColor: '#fde68a' }}>
            <strong>{fastingCount}</strong> Perlu Berpuasa (Akan Datang)
          </div>
        </div>

        {/* Filter Bar */}
        <div style={styles.filterBar}>
          <input
            type="text"
            placeholder="Tapis dengan nama pesakit atau MRN..."
            value={nameFilter}
            onChange={(e) => setNameFilter(e.target.value)}
            style={styles.filterInput}
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | AppointmentType)}
            style={styles.filterSelect}
          >
            <option value="ALL">Semua Jenis Lawatan</option>
            <option value="DOCTOR_TCA">TCA Doktor</option>
            <option value="PHARMACY_REFILL">Isi Semula Farmasi (MyUBAT)</option>
          </select>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            style={styles.filterSelect}
          >
            <option value="ALL">Semua Tahun</option>
            {uniqueYears.map((yr) => (
              <option key={yr} value={yr}>
                Tahun {yr}
              </option>
            ))}
          </select>
          <span style={styles.countText}>
            Menunjukkan {filteredAppointments.length} temujanji
          </span>
        </div>

        <div style={styles.cardsGrid}>
          {filteredAppointments.map((apt) => {
            const isDone = apt.status === 'Completed';
            return (
              <div key={apt.id} style={styles.card}>
                <div style={styles.cardHeader}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span style={styles.mrnTag}>{apt.mrn}</span>
                    {apt.appointmentType && (
                      <span style={styles.typePill}>
                        {apt.appointmentType === 'PHARMACY_REFILL' ? 'Isi Semula Farmasi' : 'TCA Doktor'}
                      </span>
                    )}
                  </div>
                  <span
                    style={{
                      ...styles.statusPill,
                      backgroundColor: isDone ? '#ecfdf5' : '#eff6ff',
                      color: isDone ? '#065f46' : '#1d4ed8',
                    }}
                  >
                    {STATUS_TEXT[apt.status] || apt.status}
                  </span>
                </div>

                <h3 style={styles.patientName}>{apt.patientName}</h3>
                <div style={styles.deptBadge}>{apt.department}</div>

                <div style={styles.detailsBox}>
                  <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Dijadualkan:</span>
                    <span style={styles.detailValue}>{apt.dateTime}</span>
                  </div>
                  <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Fokus:</span>
                    <span style={styles.detailValue}>{apt.primaryComplaint}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' }}>
                    {apt.fastingRequired && (
                      <span style={styles.fastingBadge}>Puasa (Puasa 10 malam)</span>
                    )}
                    {apt.arrivedAt ? (
                      <span style={styles.arrivedBadge}>Tiba: {apt.arrivedAt}</span>
                    ) : (
                      !isDone && <span style={styles.waitingBadge}>Menunggu Ketibaan</span>
                    )}
                  </div>
                </div>

                {apt.doctorRemarks && (
                  <div style={styles.noteBox}>
                    <strong>Nota Doktor (HIS):</strong> {apt.doctorRemarks}
                  </div>
                )}

                <div style={styles.cardActions}>
                  {!apt.arrivedAt && !isDone && (
                    <Button variant="secondary" onClick={() => handleMarkArrived(apt)}>
                      Tanda Tiba
                    </Button>
                  )}
                  {!isDone && (
                    <Button variant="secondary" onClick={() => handleTriggerReminder(apt)}>
                      Ingatkan Telegram
                    </Button>
                  )}
                  {!isDone && (
                    <Button variant="primary" onClick={() => handleMarkCompleted(apt)}>
                      Tanda Selesai
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
};

export default AppointmentSum;

const styles: Record<string, React.CSSProperties> = {
  page: { backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: '"Inter", sans-serif' },
  container: { maxWidth: '1240px', margin: '0 auto', padding: '32px 24px' },
  pageHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '18px', flexWrap: 'wrap' },
  title: { margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' },
  subtitle: { margin: '6px 0 0', color: '#64748b', fontSize: '0.95rem' },
  toast: { marginBottom: '16px', padding: '10px 14px', borderRadius: '10px', backgroundColor: '#0f766e', color: '#fff', fontSize: '0.88rem', fontWeight: 600 },
  summaryRow: { display: 'flex', gap: '12px', marginBottom: '16px', flexWrap: 'wrap' },
  summaryChip: { backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '8px 14px', fontSize: '0.85rem', color: '#334155' },
  filterBar: { display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' },
  filterInput: { flex: 1, minWidth: '220px', maxWidth: '340px', padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: '#fff' },
  filterSelect: { padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: '#fff', fontWeight: 600, color: '#0f172a' },
  countText: { fontSize: '0.85rem', fontWeight: 600, color: '#64748b', marginLeft: 'auto' },
  cardsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(360px, 1fr))', gap: '20px' },
  card: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px', boxShadow: '0 4px 12px rgba(15,23,42,0.03)' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  mrnTag: { fontFamily: 'monospace', fontSize: '0.78rem', fontWeight: 700, color: '#0f766e', backgroundColor: '#f0fdfa', padding: '3px 8px', borderRadius: '6px' },
  typePill: { fontSize: '0.72rem', fontWeight: 700, color: '#475569', backgroundColor: '#f1f5f9', padding: '3px 8px', borderRadius: '6px' },
  statusPill: { padding: '4px 10px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 700 },
  patientName: { margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' },
  deptBadge: { fontSize: '0.84rem', fontWeight: 600, color: '#0f766e' },
  detailsBox: { backgroundColor: '#f8fafc', borderRadius: '10px', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' },
  detailRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', gap: '8px' },
  detailLabel: { color: '#64748b', fontWeight: 600 },
  detailValue: { color: '#0f172a', fontWeight: 600, textAlign: 'right' },
  fastingBadge: { fontSize: '0.74rem', fontWeight: 700, color: '#b45309', backgroundColor: '#fef3c7', padding: '3px 8px', borderRadius: '6px' },
  arrivedBadge: { fontSize: '0.74rem', fontWeight: 700, color: '#065f46', backgroundColor: '#ecfdf5', padding: '3px 8px', borderRadius: '6px' },
  waitingBadge: { fontSize: '0.74rem', fontWeight: 600, color: '#475569', backgroundColor: '#e2e8f0', padding: '3px 8px', borderRadius: '6px' },
  noteBox: { fontSize: '0.83rem', color: '#334155', backgroundColor: '#fffbeb', border: '1px solid #fde68a', padding: '10px', borderRadius: '8px' },
  cardActions: { marginTop: 'auto', display: 'flex', gap: '8px', flexWrap: 'wrap', paddingTop: '6px' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 200 },
  modal: { backgroundColor: '#fff', borderRadius: '14px', maxWidth: '500px', width: '100%', padding: '24px', boxShadow: '0 20px 40px rgba(15,23,42,0.2)' },
  label: { display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '6px' },
  input: { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' },
};
