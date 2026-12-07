import React, { useState } from 'react';
import AppHeader from '../components/AppHeader';
import Button from '../components/button';
import { apiFetch } from '../api/client';
import { useAutoRefresh } from '../hooks/useAutoRefresh';
import { MOCK_PATIENTS } from '../data/mockData';
import type { DischargeHistoryEntry, Patient } from '../types/patient';

export const Patients: React.FC = () => {
  const [patients, setPatients] = useState<Patient[]>(MOCK_PATIENTS);
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [yearFilter, setYearFilter] = useState<string>('ALL');
  const [isLive, setIsLive] = useState(false);

  const loadPatients = async () => {
    try {
      const data = await apiFetch<Patient[]>('/api/patients');
      if (Array.isArray(data)) {
        setPatients(data);
        setSelectedPatient((prev) =>
          prev ? data.find((p) => p.id === prev.id) || prev : null
        );
        setIsLive(true);
      }
    } catch {
      setIsLive(false);
    }
  };

  useAutoRefresh(loadPatients, 5000);

  const openPatientPopup = (patient: Patient) => {
    setSelectedPatient(patient);
    setYearFilter('ALL');
  };

  const filtered = patients.filter(
    (p) =>
      p.fullName.toLowerCase().includes(search.toLowerCase()) ||
      p.mrn.toLowerCase().includes(search.toLowerCase()) ||
      p.diagnosis.toLowerCase().includes(search.toLowerCase())
  );

  // Build unified chronological transcript (latest + past history)
  const getTranscriptEntries = (patient: Patient): DischargeHistoryEntry[] => {
    const latestYear = (patient.dischargeTimestamp || patient.registeredAt || '2026').slice(0, 4);
    const latestEntry: DischargeHistoryEntry = {
      id: 'latest',
      year: latestYear,
      dischargeDate: patient.dischargeTimestamp
        ? patient.dischargeTimestamp.split('T')[0]
        : patient.registeredAt,
      hospitalSource: patient.hospitalSource || 'Mock Hospital HIS',
      department: patient.department || 'Klinik Perubatan Am (MOPD)',
      doctorName: patient.doctorName || '—',
      diagnosis: patient.diagnosis,
      medications: patient.medications,
      farmasiRefillDate: patient.farmasiRefillDate,
      doctorTcaDate: patient.doctorTcaDate,
      doctorRemarks: patient.doctorRemarks,
    };

    const past = (patient.history || []).filter(
      (h) => h.dischargeDate !== latestEntry.dischargeDate
    );

    return [latestEntry, ...past].sort((a, b) =>
      b.dischargeDate.localeCompare(a.dischargeDate)
    );
  };

  const transcriptEntries = selectedPatient ? getTranscriptEntries(selectedPatient) : [];
  const availableYears = Array.from(new Set(transcriptEntries.map((e) => e.year))).sort((a, b) =>
    b.localeCompare(a)
  );
  const visibleEntries = transcriptEntries.filter(
    (e) => yearFilter === 'ALL' || e.year === yearFilter
  );

  return (
    <div style={styles.page}>
      <AppHeader />

      <main style={styles.container}>
        <div style={styles.pageHeader}>
          <div>
            <h1 style={styles.title}>Direktori Pesakit Discaj</h1>
            <p style={styles.subtitle}>
              Disegerakkan dari Simulator hospital system. Klik mana-mana baris pesakit untuk melihat transkrip perubatan penuh (bacaan sahaja) dan kod QR Telegram unik mereka.
            </p>
          </div>
          <div style={styles.headerActions}>
            <span
              style={{
                ...styles.badge,
                backgroundColor: isLive ? '#ecfdf5' : '#fef3c7',
                color: isLive ? '#065f46' : '#92400e',
              }}
            >
              {isLive ? 'Data RDS Langsung' : 'Mod Pratonton (Data Demo)'}
            </span>
            <Button variant="secondary" onClick={loadPatients}>
              Segar Semula
            </Button>
          </div>
        </div>

        <div style={styles.toolbar}>
          <input
            type="text"
            placeholder="Cari dengan MRN, nama pesakit, atau diagnosis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={styles.searchInput}
          />
          <span style={styles.countText}>{filtered.length} pesakit</span>
        </div>

        {/* Row List */}
        <section style={styles.tableCard}>
          <div style={styles.tableHeader}>
            <span>MRN / Sumber</span>
            <span>Nama Pesakit & IC</span>
            <span>Diagnosis Terkini & Doktor</span>
            <span>Ubat</span>
            <span>Bot Telegram</span>
          </div>

          {filtered.length === 0 ? (
            <div style={styles.emptyState}>Tiada pesakit yang sepadan dijumpai.</div>
          ) : (
            filtered.map((patient) => (
              <div
                key={patient.id}
                onClick={() => openPatientPopup(patient)}
                style={styles.tableRow}
              >
                <div>
                  <div style={styles.mrnTag}>{patient.mrn}</div>
                  <div style={styles.subText}>{patient.hospitalSource || 'Hospital HIS'}</div>
                </div>

                <div>
                  <div style={styles.primaryText}>{patient.fullName}</div>
                  <div style={styles.subText}>IC: {patient.syntheticIc || '—'}</div></div>

                <div>
                  <div style={styles.primaryText}>{patient.diagnosis}</div>
                  <div style={styles.subText}>
                    {patient.doctorName || patient.department || 'MOPD'}
                  </div>
                </div>

                <div>
                  <span style={styles.medPill}>{patient.medications.length} dipreskripsi</span>
                </div>

                <div>
                  <span
                    style={{
                      ...styles.statusBadge,
                      backgroundColor: patient.telegramBotConnected ? '#ecfdf5' : '#fff7ed',
                      color: patient.telegramBotConnected ? '#065f46' : '#c2410c',
                      borderColor: patient.telegramBotConnected ? '#a7f3d0' : '#fed7aa',
                    }}
                  >
                    {patient.telegramBotConnected ? 'Disambungkan' : 'Imbas QR'}
                  </span>
                </div>
              </div>
            ))
          )}
        </section>
      </main>

      {/* Full Patient Transcript & Sticky QR Popup */}
      {selectedPatient && (
        <div style={styles.modalOverlay} onClick={() => setSelectedPatient(null)}>
          <div style={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <div>
                <div style={styles.reportEyebrow}>REKOD KLINIKAL & TRANSKRIP PESAKIT</div>
                <h2 style={styles.modalTitle}>{selectedPatient.fullName}</h2>
                <div style={styles.subText}>
                  {selectedPatient.mrn} · IC: {selectedPatient.syntheticIc || '—'} ·{' '}
                  {selectedPatient.hospitalSource || 'Mock Hospital HIS'}
                </div>
              </div>
              <button style={styles.closeBtn} onClick={() => setSelectedPatient(null)}>
                &times;
              </button>
            </div>

            <div style={styles.modalBody}>
              {/* Left Column: Full Transcript Divided by Year & Date */}
              <div style={styles.transcriptColumn}>
                <div style={styles.transcriptToolbar}>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f172a' }}>
                      Transkrip Discaj & Temujanji
                    </h3>
                    <span style={styles.subText}>
                      Menunjukkan {visibleEntries.length} daripada {transcriptEntries.length} rekod klinikal
                    </span>
                  </div>
                  <select
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    style={styles.yearSelect}
                  >
                    <option value="ALL">Semua Tahun</option>
                    {availableYears.map((yr) => (
                      <option key={yr} value={yr}>
                        Tahun {yr}
                      </option>
                    ))}
                  </select>
                </div>

                {visibleEntries.map((entry, idx) => (
                  <div
                    key={entry.id}
                    style={{
                      ...styles.entryCard,
                      borderColor: idx === 0 && yearFilter === 'ALL' ? '#99f6e4' : '#e2e8f0',
                    }}
                  >
                    <div style={styles.entryHeader}>
                      <div>
                        <span style={styles.yearBadge}>{entry.year}</span>
                        <strong style={{ marginLeft: '8px', color: '#0f172a', fontSize: '0.95rem' }}>
                          {entry.dischargeDate}
                        </strong>
                        {entry.id === 'latest' && (
                          <span style={styles.latestTag}>TERKINI</span>
                        )}
                      </div>
                      <span style={styles.subText}>{entry.department}</span>
                    </div>

                    <div style={styles.entryMeta}>
                      <div><strong>Doktor:</strong> {entry.doctorName}</div>
                      <div><strong>Diagnosis:</strong> {entry.diagnosis}</div>
                    </div>

                    <div style={{ marginTop: '10px' }}>
                      <div style={styles.miniHeading}>Ubat Dipreskripsi (NPRA / KKM)</div>
                      {entry.medications.length === 0 ? (
                        <div style={styles.subText}>Tiada ubat dipreskripsi pada lawatan ini.</div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                          {entry.medications.map((med) => (
                            <div key={med.id} style={styles.medRow}>
                              <div style={{ fontWeight: 700, fontSize: '0.84rem', color: '#0f172a' }}>
                                {med.name}
                                {med.regNo && <span style={styles.regTag}>{med.regNo}</span>}
                              </div>
                              <div style={styles.subText}>
                                {med.dosage} · {med.mealInstruction || med.frequency}
                                {med.totalPillsDispensed
                                  ? ` · Stok: ${med.remainingPills ?? med.totalPillsDispensed}/${med.totalPillsDispensed} pil`
                                  : ''}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div style={{ marginTop: '10px' }}>
                      <div style={styles.miniHeading}>Ringkasan Temujanji & Nota Doktor</div>
                      {(entry.farmasiRefillDate || entry.doctorTcaDate) && (
                        <div style={{ display: 'flex', gap: '16px', fontSize: '0.82rem', color: '#334155', marginBottom: '6px', flexWrap: 'wrap' }}>
                          {entry.farmasiRefillDate && (
                            <span><strong>Isi Semula Farmasi:</strong> {entry.farmasiRefillDate}</span>
                          )}
                          {entry.doctorTcaDate && (
                            <span><strong>TCA Doktor:</strong> {entry.doctorTcaDate}</span>
                          )}
                        </div>
                      )}

                      <div style={styles.remarksBox}>
                        {entry.doctorRemarks || 'Tiada nota doktor direkodkan.'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Right Column: Sticky Profile + Unique QR */}
              <div style={styles.stickyColumn}>
                <div style={styles.profileCard}>
                  <h4 style={styles.sectionHeading}>Pesakit & Penjaga</h4>
                  <div style={styles.profileList}>
                    <div><strong>Nama:</strong> {selectedPatient.fullName}</div>
                    <div><strong>MRN:</strong> {selectedPatient.mrn}</div>
                    <div><strong>IC:</strong> {selectedPatient.syntheticIc || '—'}</div>
                    <div><strong>Penjaga:</strong> {selectedPatient.caregiverName || '—'}</div>
                    <div><strong>Telefon Penjaga:</strong> {selectedPatient.caregiverPhone || '—'}</div>
                  </div>
                </div>

                <div style={styles.qrCard}>
                  <div style={styles.qrTitle}>Bot Hermes + ILMU Unik</div>
                  <p style={styles.qrSubtitle}>
                    Imbas dengan Telegram untuk mengikat <strong>{selectedPatient.mrn}</strong> bagi peringatan & triage diperibadikan.
                  </p>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(
                      selectedPatient.telegramQrUrl ||
                        `https://t.me/ilmu_eubat_bot?start=${selectedPatient.mrn}`
                    )}`}
                    alt={`QR untuk ${selectedPatient.mrn}`}
                    style={styles.qrImage}
                  />
                  <div style={styles.qrCodeLink}>
                    {selectedPatient.telegramQrUrl ||
                      `https://t.me/ilmu_eubat_bot?start=${selectedPatient.mrn}`}
                  </div>
                  <div
                    style={{
                      ...styles.statusBadge,
                      marginTop: '10px',
                      backgroundColor: selectedPatient.telegramBotConnected ? '#ecfdf5' : '#fff7ed',
                      color: selectedPatient.telegramBotConnected ? '#065f46' : '#c2410c',
                    }}
                  >
                    {selectedPatient.telegramBotConnected
                      ? 'Bot Dipasangkan & Aktif'
                      : 'Menunggu Imbasan Pesakit'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Patients;

const styles: Record<string, React.CSSProperties> = {
  page: { backgroundColor: '#f8fafc', minHeight: '100vh', fontFamily: '"Inter", sans-serif' },
  container: { maxWidth: '1240px', margin: '0 auto', padding: '32px 24px' },
  pageHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', marginBottom: '24px', flexWrap: 'wrap' },
  title: { margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#0f172a' },
  subtitle: { margin: '6px 0 0', color: '#64748b', fontSize: '0.95rem' },
  headerActions: { display: 'flex', alignItems: 'center', gap: '12px' },
  badge: { padding: '6px 12px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 700 },
  toolbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px', marginBottom: '16px' },
  searchInput: { flex: 1, maxWidth: '420px', padding: '10px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.9rem', backgroundColor: '#fff' },
  countText: { color: '#64748b', fontSize: '0.85rem', fontWeight: 600 },
  tableCard: { backgroundColor: '#fff', borderRadius: '14px', border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 4px 12px rgba(15,23,42,0.03)' },
  tableHeader: { display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 1.6fr 0.9fr 0.9fr', gap: '12px', padding: '14px 20px', backgroundColor: '#f1f5f9', fontSize: '0.78rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase' },
  tableRow: { display: 'grid', gridTemplateColumns: '1.2fr 1.6fr 1.6fr 0.9fr 0.9fr', gap: '12px', padding: '16px 20px', borderTop: '1px solid #e2e8f0', alignItems: 'center', cursor: 'pointer' },
  mrnTag: { display: 'inline-block', fontFamily: 'monospace', fontWeight: 700, fontSize: '0.82rem', color: '#0f766e', backgroundColor: '#f0fdfa', padding: '3px 8px', borderRadius: '6px' },
  primaryText: { fontWeight: 600, color: '#0f172a', fontSize: '0.92rem' },
  subText: { color: '#64748b', fontSize: '0.8rem', marginTop: '2px' },
  medPill: { backgroundColor: '#eff6ff', color: '#1d4ed8', padding: '4px 10px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 600 },
  statusBadge: { display: 'inline-block', padding: '4px 10px', borderRadius: '999px', fontSize: '0.78rem', fontWeight: 700, border: '1px solid transparent' },
  emptyState: { padding: '48px', textAlign: 'center', color: '#64748b' },
  modalOverlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', zIndex: 200 },
  modal: { backgroundColor: '#fff', borderRadius: '16px', maxWidth: '1040px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 24px 48px rgba(15,23,42,0.2)' },
  modalHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', padding: '18px 24px', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, backgroundColor: '#fff', zIndex: 10 },
  reportEyebrow: { fontSize: '0.72rem', fontWeight: 800, color: '#0f766e', letterSpacing: '0.06em' },
  modalTitle: { margin: '4px 0', fontSize: '1.35rem', fontWeight: 800, color: '#0f172a' },
  closeBtn: { border: 'none', background: '#f1f5f9', width: '34px', height: '34px', borderRadius: '8px', fontSize: '1.25rem', cursor: 'pointer', color: '#334155' },
  modalBody: { display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: '24px', padding: '24px', alignItems: 'start' },
  transcriptColumn: { display: 'flex', flexDirection: 'column', gap: '14px' },
  transcriptToolbar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', paddingBottom: '8px', borderBottom: '1px solid #e2e8f0' },
  yearSelect: { padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem', backgroundColor: '#fff', fontWeight: 600, color: '#0f172a' },
  entryCard: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px' },
  entryHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' },
  yearBadge: { backgroundColor: '#0f766e', color: '#fff', fontSize: '0.74rem', fontWeight: 700, padding: '2px 8px', borderRadius: '6px' },
  latestTag: { marginLeft: '8px', backgroundColor: '#ccfbf1', color: '#0f766e', fontSize: '0.7rem', fontWeight: 800, padding: '2px 7px', borderRadius: '999px' },
  entryMeta: { fontSize: '0.86rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' },
  miniHeading: { fontSize: '0.76rem', fontWeight: 700, color: '#0f766e', textTransform: 'uppercase', marginBottom: '6px' },
  medRow: { backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px 12px' },
  regTag: { fontSize: '0.72rem', fontWeight: 600, color: '#475569', backgroundColor: '#f1f5f9', padding: '2px 6px', borderRadius: '4px', marginLeft: '6px' },
  remarksRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px' },
  remarksBox: { flex: 1, backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', padding: '8px 12px', borderRadius: '8px', fontSize: '0.84rem' },
  inlineEditBtn: { border: '1px solid #cbd5e1', backgroundColor: '#fff', color: '#0f172a', padding: '7px 10px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  textarea: { width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', boxSizing: 'border-box' },
  stickyColumn: { position: 'sticky', top: '90px', display: 'flex', flexDirection: 'column', gap: '16px' },
  profileCard: { backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '16px' },
  sectionHeading: { margin: '0 0 10px', fontSize: '0.82rem', fontWeight: 800, color: '#0f766e', textTransform: 'uppercase' },
  profileList: { display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '0.85rem', color: '#334155' },
  qrCard: { backgroundColor: '#f0fdfa', border: '1px solid #99f6e4', borderRadius: '14px', padding: '18px', textAlign: 'center' },
  qrTitle: { fontWeight: 800, fontSize: '0.98rem', color: '#0f172a' },
  qrSubtitle: { fontSize: '0.8rem', color: '#475569', margin: '6px 0 12px' },
  qrImage: { width: '170px', height: '170px', borderRadius: '12px', backgroundColor: '#fff', padding: '8px', border: '1px solid #ccfbf1' },
  qrCodeLink: { marginTop: '8px', fontSize: '0.7rem', wordBreak: 'break-all', color: '#0f766e', fontFamily: 'monospace' },
};
