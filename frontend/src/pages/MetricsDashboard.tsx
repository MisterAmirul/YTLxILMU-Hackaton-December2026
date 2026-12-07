import React, { useState } from 'react';
import Button from '../components/button';
import AppHeader from '../components/AppHeader';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { MOCK_SIDE_EFFECTS } from '../data/mockData';
import type { SideEffectReport } from '../types/patient';

interface DailyTrendPoint {
  day: string;
  remindersSent: number;
  responses: number;
}

export const MetricsDashboard: React.FC = () => {
  const [reports, setReports] = useState<SideEffectReport[]>(MOCK_SIDE_EFFECTS);
  const [trend, setTrend] = useState<DailyTrendPoint[]>([]);
  const [reminderStats, setReminderStats] = useState({ taken: 0, missed: 0, pending: 0 });
  const [showAddModal, setShowAddModal] = useState(false);
  const [newReport, setNewReport] = useState({
    patientName: '',
    medicationName: '',
    symptom: '',
    severity: 'Medium' as SideEffectReport['severity'],
  });

  const loadMetrics = async () => {
    try {
      const data = await apiFetch<{
        reports: SideEffectReport[];
        trend: DailyTrendPoint[];
        reminderStats: { taken: number; missed: number; pending: number };
      }>('/api/dashboard/metrics');
      if (data.reports) setReports(data.reports);
      if (data.trend) setTrend(data.trend);
      if (data.reminderStats) setReminderStats(data.reminderStats);
    } catch {
      // fallback to preview data
    }
  };

  useAutoRefresh(loadMetrics, 5000);

  const totalReminders = reminderStats.taken + reminderStats.missed + reminderStats.pending;
  const successPct = totalReminders > 0 ? Math.round((reminderStats.taken / totalReminders) * 100) : 0;
  const criticalCount = reports.filter((r) => r.severity === 'Critical' || r.severity === 'High').length;

  // Pie chart geometry (SVG stroke-dasharray)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const takenArc = totalReminders ? (reminderStats.taken / totalReminders) * circumference : 0;
  const missedArc = totalReminders ? (reminderStats.missed / totalReminders) * circumference : 0;
  const pendingArc = totalReminders ? (reminderStats.pending / totalReminders) * circumference : 0;

  // Line chart geometry
  const maxVal = Math.max(...trend.map((d) => Math.max(d.remindersSent, d.responses)), 10);
  const chartW = 460;
  const chartH = 160;
  const toPoints = (key: 'remindersSent' | 'responses') =>
    trend
      .map((d, idx) => {
        const x = 30 + (idx * (chartW - 60)) / Math.max(trend.length - 1, 1);
        const y = chartH - 25 - ((d[key] / maxVal) * (chartH - 45));
        return `${x},${y}`;
      })
      .join(' ');

  const handleAddLiveReport = (e: React.FormEvent) => {
    e.preventDefault();
    const created: SideEffectReport = {
      id: Date.now().toString(),
      patientId: `P-${Date.now().toString().slice(-4)}`,
      patientName: newReport.patientName,
      medicationName: newReport.medicationName,
      symptom: newReport.symptom,
      severity: newReport.severity,
      reportedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setReports((prev) => [created, ...prev]);
    setShowAddModal(false);
    setNewReport({ patientName: '', medicationName: '', symptom: '', severity: 'Medium' });
  };

  const handleResolve = async (id: string) => {
    try {
      await apiFetch(`/api/side-effects/${id}/resolve`, { method: 'PATCH' });
    } catch {
      // offline preview
    }
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, resolved: true } : r)));
  };

  return (
    <div style={styles.page}>
      <AppHeader />

      <main style={styles.container}>
        <div style={styles.pageHeader}>
          <div>
            <h1 style={styles.title}>Metrik Keselamatan & Peringatan AI</h1>
            <p style={styles.subtitle}>
              Kadar kejayaan peringatan Telegram, trend respons pesakit, dan triage reaksi buruk oleh ILMU AI.
            </p>
          </div>
          <Button variant="primary" onClick={() => setShowAddModal(true)}>
            + Log Kesan Sampingan Baharu
          </Button>
        </div>

        {/* KPI Cards */}
        <div style={styles.metricsGrid}>
          <div style={styles.metricCard}>
            <span style={styles.metricLabel}>Kadar Kejayaan Peringatan AI</span>
            <div style={{ ...styles.metricValue, color: '#0f766e' }}>{successPct}%</div>
            <span style={styles.metricSub}>{reminderStats.taken} / {totalReminders} disahkan</span>
          </div>
          <div style={styles.metricCard}>
            <span style={styles.metricLabel}>Peristiwa Buruk Direkodkan</span>
            <div style={styles.metricValue}>{reports.length}</div>
            <span style={styles.metricSub}>Ditriage oleh Chat ILMU</span>
          </div>
          <div style={styles.metricCard}>
            <span style={styles.metricLabel}>Penanda Tinggi & Kritikal</span>
            <div style={{ ...styles.metricValue, color: criticalCount > 0 ? '#dc2626' : '#0f172a' }}>
              {criticalCount}
            </div>
            <span style={styles.metricSub}>Semakan klinikal segera</span>
          </div>
          <div style={styles.metricCard}>
            <span style={styles.metricLabel}>Dos Tidak Diambil</span>
            <div style={{ ...styles.metricValue, color: '#d97706' }}>{reminderStats.missed}</div>
            <span style={styles.metricSub}>Eskalasi kepada penjaga</span>
          </div>
        </div>

        {/* Pie Chart + Line Chart */}
        <div style={styles.chartsGrid}>
          <section style={styles.chartCard}>
            <h2 style={styles.chartTitle}>Hasil Peringatan (Carta Pai)</h2>
            <div style={styles.pieWrapper}>
              <svg width="150" height="150" viewBox="0 0 140 140">
                <circle cx="70" cy="70" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="18" />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="18"
                  strokeDasharray={`${takenArc} ${circumference}`}
                  transform="rotate(-90 70 70)"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="18"
                  strokeDasharray={`${missedArc} ${circumference}`}
                  strokeDashoffset={-takenArc}
                  transform="rotate(-90 70 70)"
                />
                <circle
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="18"
                  strokeDasharray={`${pendingArc} ${circumference}`}
                  strokeDashoffset={-(takenArc + missedArc)}
                  transform="rotate(-90 70 70)"
                />
                <text x="70" y="75" textAnchor="middle" fontSize="18" fontWeight="800" fill="#0f172a">
                  {successPct}%
                </text>
              </svg>

              <div style={styles.legend}>
                <div><span style={{ ...styles.dot, backgroundColor: '#0f766e' }} /> Diambil: <strong>{reminderStats.taken}</strong></div>
                <div><span style={{ ...styles.dot, backgroundColor: '#f59e0b' }} /> Terlepas: <strong>{reminderStats.missed}</strong></div>
                <div><span style={{ ...styles.dot, backgroundColor: '#94a3b8' }} /> Menunggu: <strong>{reminderStats.pending}</strong></div>
              </div>
            </div>
          </section>

          <section style={styles.chartCard}>
            <h2 style={styles.chartTitle}>Peringatan AI Harian vs. Respons Pesakit (Carta Garisan)</h2>
            <svg width="100%" viewBox={`0 0 ${chartW} ${chartH}`} style={{ overflow: 'visible' }}>
              <polyline fill="none" stroke="#94a3b8" strokeWidth="2.5" points={toPoints('remindersSent')} />
              <polyline fill="none" stroke="#0f766e" strokeWidth="3" points={toPoints('responses')} />
              {trend.map((d, idx) => {
                const x = 30 + (idx * (chartW - 60)) / Math.max(trend.length - 1, 1);
                return (
                  <text key={d.day} x={x} y={chartH - 4} textAnchor="middle" fontSize="11" fill="#64748b">
                    {d.day}
                  </text>
                );
              })}
            </svg>
            <div style={{ display: 'flex', gap: '16px', fontSize: '0.8rem', color: '#475569', marginTop: '6px' }}>
              <span><span style={{ ...styles.dot, backgroundColor: '#94a3b8' }} /> Peringatan Dihantar</span>
              <span><span style={{ ...styles.dot, backgroundColor: '#0f766e' }} /> Respons Pesakit</span>
            </div>
          </section>
        </div>

        {/* Adverse Event Stream */}
        <section style={styles.feedCard}>
          <h2 style={styles.chartTitle}>Aliran Peristiwa Buruk Masa Nyata</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {reports.map((r) => (
              <div key={r.id} style={styles.alertRow}>
                <div>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <strong>{r.patientName}</strong>
                    <span style={styles.medTag}>{r.medicationName}</span>
                    <span style={styles.sevTag}>{r.severity}</span>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{r.reportedAt}</span>
                  </div>
                  <div style={{ marginTop: '4px', fontSize: '0.9rem', color: '#0f172a' }}>{r.symptom}</div>
                  {r.aiTriageSummary && (
                    <div style={{ marginTop: '4px', fontSize: '0.8rem', color: '#92400e' }}>{r.aiTriageSummary}</div>
                  )}
                </div>
                <Button
                  variant="secondary"
                  onClick={() => handleResolve(r.id)}
                  style={{ opacity: r.resolved ? 0.6 : 1 }}
                >
                  {r.resolved ? 'Selesai' : 'Tanda Selesai'}
                </Button>
              </div>
            ))}
          </div>
        </section>
      </main>

      {showAddModal && (
        <div style={styles.modalOverlay} onClick={() => setShowAddModal(false)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ margin: '0 0 14px', fontSize: '1.2rem' }}>Simulasi Laporan Kesan Sampingan</h2>
            <form onSubmit={handleAddLiveReport} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                required
                placeholder="Nama Pesakit"
                value={newReport.patientName}
                onChange={(e) => setNewReport({ ...newReport, patientName: e.target.value })}
                style={styles.input}
              />
              <input
                required
                placeholder="Nama Ubat"
                value={newReport.medicationName}
                onChange={(e) => setNewReport({ ...newReport, medicationName: e.target.value })}
                style={styles.input}
              />
              <textarea
                required
                rows={3}
                placeholder="Gejala dilaporkan..."
                value={newReport.symptom}
                onChange={(e) => setNewReport({ ...newReport, symptom: e.target.value })}
                style={styles.input}
              />
              <select
                value={newReport.severity}
                onChange={(e) =>
                  setNewReport({ ...newReport, severity: e.target.value as SideEffectReport['severity'] })
                }
                style={styles.input}
              >
                <option value="Low">Rendah</option>
                <option value="Medium">Sederhana</option>
                <option value="High">Tinggi</option>
                <option value="Critical">Kritikal</option>
              </select>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <Button variant="secondary" type="button" onClick={() => setShowAddModal(false)}>
                  Batal
                </Button>
                <Button variant="primary" type="submit">
                  Tambah Laporan
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MetricsDashboard;

const styles: Record<string, React.CSSProperties> = {
  page: { backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: '"Inter", sans-serif' },
  container: { maxWidth: '1240px', margin: '0 auto', padding: '32px 24px' },
  pageHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  title: { margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' },
  subtitle: { margin: '6px 0 0', color: '#64748b', fontSize: '0.95rem' },
  metricsGrid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' },
  metricCard: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '18px 20px' },
  metricLabel: { fontSize: '0.8rem', fontWeight: 600, color: '#64748b' },
  metricValue: { fontSize: '1.9rem', fontWeight: 800, color: '#0f172a', margin: '6px 0 2px' },
  metricSub: { fontSize: '0.78rem', color: '#64748b' },
  chartsGrid: { display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: '20px', marginBottom: '24px' },
  chartCard: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '20px 24px' },
  chartTitle: { margin: '0 0 14px', fontSize: '1rem', fontWeight: 700, color: '#0f172a' },
  pieWrapper: { display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' },
  legend: { display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.88rem', color: '#334155' },
  dot: { display: 'inline-block', width: '10px', height: '10px', borderRadius: '50%', marginRight: '8px' },
  feedCard: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', padding: '20px 24px' },
  alertRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', padding: '14px', borderRadius: '10px', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' },
  medTag: { fontSize: '0.75rem', fontWeight: 600, backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '2px 8px', borderRadius: '6px' },
  sevTag: { fontSize: '0.75rem', fontWeight: 700, backgroundColor: '#fef3c7', color: '#b45309', padding: '2px 8px', borderRadius: '999px' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 200 },
  modal: { backgroundColor: '#fff', borderRadius: '14px', maxWidth: '460px', width: '100%', padding: '24px' },
  input: { width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', boxSizing: 'border-box' },
};
