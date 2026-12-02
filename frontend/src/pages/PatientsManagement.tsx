import React, { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import Button from '../components/button';
import { apiFetch } from '../api/client';
import { MOCK_MONITORING_LOGS, MOCK_PATIENTS } from '../data/mockData';
import type { MonitoringLog, Patient } from '../types/patient';

type FilterTab = 'ALL' | 'MED_REMINDER' | 'SIDE_EFFECT' | 'APPOINTMENT_ARRIVAL';

export const PatientsManagement: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>(MOCK_PATIENTS);
  const [logs, setLogs] = useState<MonitoringLog[]>(MOCK_MONITORING_LOGS);
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');
  const [isLive, setIsLive] = useState(false);
  const [triggerMsg, setTriggerMsg] = useState<string | null>(null);

  const loadMonitoring = async () => {
    try {
      const data = await apiFetch<{ patients: Patient[]; logs: MonitoringLog[] }>(
        '/api/patients/monitoring'
      );
      if (data.patients) setPatients(data.patients);
      if (data.logs) setLogs(data.logs);
      setIsLive(true);
    } catch {
      setIsLive(false);
    }
  };

  const handleTriggerReminders = async () => {
    setTriggerMsg(null);
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/patients/trigger-reminders', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setTriggerMsg(`Sent ${res.sentCount} Telegram reminder(s) now.`);
      await loadMonitoring();
    } catch (err) {
      setTriggerMsg(`Failed to trigger reminders: ${(err as Error).message}`);
    }
  };

  useEffect(() => {
    loadMonitoring();
  }, []);

  const filteredLogs =
    activeTab === 'ALL' ? logs : logs.filter((l) => l.eventType === activeTab);

  const overallAdherence =
    patients.length > 0
      ? Math.round(
          patients.reduce((sum, p) => sum + (p.adherenceRate ?? 0), 0) / patients.length
        )
      : 0;

  return (
    <div style={styles.page}>
      <AppHeader />

      <main style={styles.container}>
        <div style={styles.pageHeader}>
          <div>
            <h1 style={styles.title}>Patient Response & Adherence Monitor</h1>
            <p style={styles.subtitle}>
              Tracks Telegram check-ins ("Dah makan ubat", side-effect follow-ups, and hospital arrival confirmations) with accumulated reminder success %.
            </p>
          </div>
          <div style={styles.headerRight}>
            <div style={styles.kpiPill}>
              <span style={styles.kpiValue}>{overallAdherence}%</span>
              <span style={styles.kpiLabel}>Accumulated Reminder Success</span>
            </div>
            <Button variant="primary" onClick={handleTriggerReminders}>
              Trigger Reminder Now (Demo)
            </Button>
            <Button variant="secondary" onClick={loadMonitoring}>
              {isLive ? 'Refresh Live' : 'Refresh (Demo)'}
            </Button>
          </div>
        </div>

        {triggerMsg && (
          <div style={{ marginBottom: '16px', padding: '10px 14px', borderRadius: '10px', backgroundColor: '#0f766e', color: '#fff', fontSize: '0.88rem', fontWeight: 600 }}>
            {triggerMsg}
          </div>
        )}

        {/* Per-patient Reminder Success % */}
        <section style={styles.card}>
          <h2 style={styles.sectionTitle}>Patient Accumulated Reminder Success</h2>
          <div style={styles.adherenceGrid}>
            {patients.map((p) => {
              const rate = p.adherenceRate ?? 0;
              return (
                <div key={p.id} style={styles.adherenceItem}>
                  <div style={styles.adherenceTop}>
                    <div>
                      <span style={styles.mrnTag}>{p.mrn}</span>
                      <div style={styles.patientName}>{p.fullName}</div>
                    </div>
                    <div style={{ ...styles.rateBadge, color: rate >= 80 ? '#065f46' : '#b45309' }}>
                      {rate}%
                    </div>
                  </div>
                  <div style={styles.progressTrack}>
                    <div
                      style={{
                        ...styles.progressFill,
                        width: `${rate}%`,
                        backgroundColor: rate >= 80 ? '#0f766e' : '#f59e0b',
                      }}
                    />
                  </div>
                  <div style={styles.subText}>
                    {p.takenCount ?? 0} of {p.totalReminders ?? 0} reminders confirmed ("Dah makan ubat")
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Response Stream */}
        <section style={{ ...styles.card, marginTop: '24px' }}>
          <div style={styles.feedHeader}>
            <h2 style={styles.sectionTitle}>Telegram Patient Responses</h2>
            <div style={styles.tabs}>
              {(
                [
                  ['ALL', 'All Responses'],
                  ['MED_REMINDER', 'Dah Makan Ubat'],
                  ['SIDE_EFFECT', 'Side Effects'],
                  ['APPOINTMENT_ARRIVAL', 'Hospital Arrival'],
                ] as [FilterTab, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setActiveTab(key)}
                  style={{
                    ...styles.tabBtn,
                    ...(activeTab === key ? styles.tabBtnActive : {}),
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '16px' }}>
            {filteredLogs.map((log) => (
              <div key={log.id} style={styles.logRow}>
                <div style={styles.logLeft}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={styles.mrnTag}>{log.mrn}</span>
                    <strong>{log.patientName}</strong>
                    <span style={styles.eventPill}>{log.eventType}</span>
                    {log.medicationName && (
                      <span style={styles.subText}>· {log.medicationName}</span>
                    )}
                  </div>
                  <div style={styles.replyText}>"{log.patientReply}"</div>
                  {log.aiTriageSummary && (
                    <div style={styles.aiBox}>{log.aiTriageSummary}</div>
                  )}
                </div>
                <div style={styles.logRight}>
                  <span style={styles.statusPill}>{log.status}</span>
                  <div style={styles.subText}>{log.createdAt}</div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

export default PatientsManagement;

const styles: Record<string, React.CSSProperties> = {
  page: { backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: '"Inter", sans-serif' },
  container: { maxWidth: '1240px', margin: '0 auto', padding: '32px 24px' },
  pageHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  title: { margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' },
  subtitle: { margin: '6px 0 0', color: '#64748b', fontSize: '0.95rem', maxWidth: '680px' },
  headerRight: { display: 'flex', alignItems: 'center', gap: '14px' },
  kpiPill: { backgroundColor: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '12px', padding: '10px 16px', textAlign: 'right' },
  kpiValue: { display: 'block', fontSize: '1.4rem', fontWeight: 800, color: '#0f766e' },
  kpiLabel: { fontSize: '0.75rem', fontWeight: 600, color: '#475569' },
  card: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '20px 24px', boxShadow: '0 4px 12px rgba(15,23,42,0.03)' },
  sectionTitle: { margin: '0 0 14px', fontSize: '1.05rem', fontWeight: 700, color: '#0f172a' },
  adherenceGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '16px' },
  adherenceItem: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px' },
  adherenceTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' },
  mrnTag: { fontFamily: 'monospace', fontSize: '0.76rem', fontWeight: 700, color: '#0f766e', backgroundColor: '#f0fdfa', padding: '2px 7px', borderRadius: '6px' },
  patientName: { fontWeight: 700, color: '#0f172a', marginTop: '4px', fontSize: '0.92rem' },
  rateBadge: { fontSize: '1.25rem', fontWeight: 800 },
  progressTrack: { height: '8px', backgroundColor: '#e2e8f0', borderRadius: '999px', overflow: 'hidden', marginBottom: '8px' },
  progressFill: { height: '100%', borderRadius: '999px' },
  subText: { fontSize: '0.78rem', color: '#64748b' },
  feedHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' },
  tabs: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
  tabBtn: { border: '1px solid #e2e8f0', backgroundColor: '#fff', color: '#475569', padding: '6px 12px', borderRadius: '8px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' },
  tabBtnActive: { backgroundColor: '#0f766e', color: '#fff', borderColor: '#0f766e' },
  logRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', padding: '14px 16px', borderRadius: '10px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' },
  logLeft: { flex: 1 },
  logRight: { textAlign: 'right', minWidth: '120px' },
  eventPill: { fontSize: '0.72rem', fontWeight: 700, backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: '999px' },
  replyText: { marginTop: '6px', fontSize: '0.92rem', color: '#0f172a', fontWeight: 500 },
  aiBox: { marginTop: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '8px 10px', borderRadius: '8px', fontSize: '0.82rem' },
  statusPill: { display: 'inline-block', padding: '3px 9px', borderRadius: '999px', fontSize: '0.74rem', fontWeight: 700, backgroundColor: '#ecfdf5', color: '#065f46', marginBottom: '4px' },
};
