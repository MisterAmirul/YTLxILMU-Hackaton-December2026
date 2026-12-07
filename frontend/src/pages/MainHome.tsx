import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/button';
import AppHeader from '../components/AppHeader';

export const MainHome: React.FC = () => {
  const [showTopAlert, setShowTopAlert] = useState(true);

  return (
    <div style={styles.page}>
      <AppHeader />


      {/* ─── 2. HERO / VALUE PROPOSITION SECTION ─── */}
      <section style={styles.heroSection}>
        <div style={styles.heroFrame}>
          {/* Left Side: Official E-Ubat Thumbnail */}
          <div style={{ ...styles.heroVisualCol, flexDirection: 'column', gap: '16px' }}>
            <img
              src="/eubat-logo.jpg"
              alt="E-Ubat Official Logo"
              style={styles.heroLogoImg}
            />
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f766e', letterSpacing: '0.02em' }}>
              Dibangunkan oleh Team x314 · UniKL MIIT
            </span>
          </div>

          {/* Right Side: Hero Copy & CTA */}
          <div style={styles.heroTextCol}>
            <div style={styles.heroPill}>
              <span style={styles.heroPillDot} />
              <span>Telemetri Klinikal Generasi Baharu</span>
            </div>

            <h1 style={styles.heroTitle}>
              Penjagaan Pesakit Berterusan & <br />
              <span style={styles.heroTitleGradient}>Kecerdasan Keselamatan Ubat</span>
            </h1>

            <p style={styles.heroSubtitle}>
              Hilangkan titik buta selepas discaj. E-Ubat menghubungkan hospital dengan pesakit melalui semakan Telegram autonomi, pengesanan awal reaksi ubat yang tidak diingini, dan aliran kerja klinikal yang bersambung.
            </p>

            {/* Hero CTA button (routes unauthenticated visitors to /auth) */}
            <div style={styles.heroButtonGroup}>
              <Link to="/auth" style={{ textDecoration: 'none' }}>
                <Button
                  variant="primary"
                  style={{
                    padding: '13px 30px',
                    fontSize: '1rem',
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '10px',
                    boxShadow: '0 8px 20px -4px rgba(15, 118, 110, 0.45)',
                  }}
                >
                  Daftar Masuk &rarr;
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Live System Metrics Bar */}
        <div style={styles.statsContainer}>
          <div style={styles.statItem}>
            <span style={styles.statNumber}>24/7</span>
            <span style={styles.statLabel}>Pengawal Agentic AI</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statItem}>
            <span style={styles.statNumber}>1-Scan</span>
            <span style={styles.statLabel}>Pendaftaran QR Segera</span>
          </div>
          <div style={styles.statDivider} />
          <div style={styles.statItem}>
            <span style={styles.statNumber}>Zero</span>
            <span style={styles.statLabel}>Tiada Pemasangan Aplikasi</span>
          </div>
        </div>
      </section>

      {/* ─── 3. CORE CAPABILITIES (3 PILLARS) ─── */}
      <section id="features" style={styles.sectionWrapper}>
        <div style={styles.sectionHeader}>
          <span style={styles.sectionTag}>ARKITEKTUR SISTEM</span>
          <h2 style={styles.sectionTitle}>Alat Berketepatan untuk Kecemerlangan Klinikal</h2>
          <p style={styles.sectionDesc}>
            Dibina khusus untuk membantu pengamal klinikal, mengurangkan kemasukan semula yang tidak perlu, dan memastikan pesakit kekal selamat dalam terapi ubat.
          </p>
        </div>

        <div style={styles.cardsGrid}>
          <div style={styles.featureCard}>
            <div style={styles.featureIconBox}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0f766e" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <h3 style={styles.featureCardTitle}>Rakan AI Telegram</h3>
            <p style={styles.featureCardText}>
              Pesakit berinteraksi secara semula jadi dalam aplikasi chat pilihan mereka. AI menjalankan semakan dos harian secara empati, menjawab soalan ubat, dan merekodkan deskripsi gejala secara kualitatif.
            </p>
            <div style={styles.featureFooterLink}>
              <Link to="/auth" style={styles.linkAccent}>Terokai Pendaftaran Pesakit &rarr;</Link>
            </div>
          </div>

          <div style={styles.featureCard}>
            <div style={styles.featureIconBox}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0f766e" strokeWidth="2">
                <path d="M18 20V10M12 20V4M6 20v-6"/>
              </svg>
            </div>
            <h3 style={styles.featureCardTitle}>Pemantauan Reaksi Masa Nyata</h3>
            <p style={styles.featureCardText}>
              Gejala yang ditandakan oleh AI diasingkan mengikut keparahan klinikal. Reaksi ubat yang tidak diingini pada tahap tinggi dan kritikal akan dipaparkan secara automatik ke meja tugas hospital untuk tindakan segera.
            </p>
            <div style={styles.featureFooterLink}>
              <Link to="/auth" style={styles.linkAccent}>Buka Grid Pemantauan &rarr;</Link>
            </div>
          </div>

          <div style={styles.featureCard}>
            <div style={styles.featureIconBox}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#0f766e" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
            </div>
            <h3 style={styles.featureCardTitle}>Kad Temujanji Bersepadu</h3>
            <p style={styles.featureCardText}>
              Doktor mengakses ringkasan langsung yang menggabungkan rejimen farmaseutikal semasa, peratusan kepatuhan ubat, dan penanda rujukan bot AI sebelum pesakit tiba.
            </p>
            <div style={styles.featureFooterLink}>
              <Link to="/auth" style={styles.linkAccent}>Lihat Jadual Perundingan &rarr;</Link>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 4. THREE-STEP WORKFLOW ─── */}
      <section style={styles.workflowSection}>
        <div style={styles.sectionWrapper}>
          <div style={styles.sectionHeader}>
            <span style={styles.sectionTag}>INTEGRASI MUDAH</span>
            <h2 style={styles.sectionTitle}>Cara E-Ubat Beroperasi</h2>
            <p style={styles.sectionDesc}>Sifar geseran untuk pembekal penjagaan kesihatan dan tanpa usaha untuk pesakit yang sedang pulih.</p>
          </div>

          <div style={styles.stepsGrid}>
            <div style={styles.stepCard}>
              <div style={styles.stepBadge}>01</div>
              <h4 style={styles.stepTitle}>Pendaftaran Klinikal</h4>
              <p style={styles.stepText}>Staf mendaftar maklumat pesakit dan menetapkan ubat yang dipreskripsi semasa discaj.</p>
            </div>

            <div style={styles.stepCard}>
              <div style={styles.stepBadge}>02</div>
              <h4 style={styles.stepTitle}>Pasangan QR Segera</h4>
              <p style={styles.stepText}>Pesakit mengimbas kod QR peribadi mereka dengan peranti mudah alih untuk memulakan bot AI Telegram.</p>
            </div>

            <div style={styles.stepCard}>
              <div style={styles.stepBadge}>03</div>
              <h4 style={styles.stepTitle}>Pemantauan Aktif</h4>
              <p style={styles.stepText}>Semakan harian melaporkan telemetri ke papan pemuka metrik hospital secara masa nyata.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 5. TEAM X314 BANNER (2-COLUMN) ─── */}
      <section style={styles.sponsorSection}>
        <div style={styles.sponsorCard}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flex: 1, flexWrap: 'wrap' }}>
            <img
              src="/eubat-logo.jpg"
              alt="E-Ubat Team x314"
              style={{
                width: '76px',
                height: '76px',
                borderRadius: '14px',
                objectFit: 'cover',
                border: '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                flexShrink: 0,
              }}
            />
            <div style={styles.sponsorContent}>
              <div style={styles.sponsorBadge}>YTL AI LABS — ILMUCODE: JOM BINA HACKATHON 2026</div>
              <h3 style={styles.sponsorTitle}>E-Ubat oleh Team x314</h3>
              <p style={styles.sponsorText}>
                Dibangunkan oleh Team x314 (Muhamad Amirul Hezzat & Nor Farzana Aqilah · UniKL MIIT) menggunakan YTL ILMU Sovereign AI untuk keselamatan ubat pesakit selepas discaj.
              </p>
            </div>
          </div>
          <div style={styles.sponsorAction}>
            <Link to="/auth" style={{ textDecoration: 'none' }}>
              <Button variant="dark">Buka Portal Staf &rarr;</Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ─── 6. FOOTER ─── */}
      <footer style={styles.footer}>
        <div style={styles.footerInner}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
              <img
                src="/eubat-logo.jpg"
                alt="E-Ubat"
                style={{
                  width: '30px',
                  height: '30px',
                  borderRadius: '8px',
                  objectFit: 'cover',
                  border: '1px solid #e2e8f0',
                }}
              />
              <strong style={{ color: '#0f172a', fontSize: '1rem', fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
                E-Ubat · Team x314
              </strong>
            </div>
            <p style={styles.footerMuted}>
              Dibangunkan oleh Team x314 — Sistem pemantauan kepatuhan ubat & rakan AI pesakit selepas discaj.
            </p>
          </div>
          <div style={styles.footerNav}>
            <Link to="/auth" style={styles.footerLink}>Pendaftaran Pesakit</Link>
            <Link to="/auth" style={styles.footerLink}>Metrik Keselamatan</Link>
            <Link to="/auth" style={styles.footerLink}>Temujanji</Link>
            <Link to="/auth" style={styles.footerLink}>Portal Staf</Link>
          </div>
        </div>
        <div style={styles.footerBottom}>
          <span>&copy; {new Date().getFullYear()} E-Ubat oleh Team x314 (UniKL MIIT). Dibina dengan YTL ILMU Sovereign AI.</span>
        </div>
      </footer>
    </div>
  );
};

export default MainHome;

const styles: Record<string, React.CSSProperties> = {
  page: {
    backgroundColor: '#f8fafc',
    minHeight: '100vh',
    color: '#0f172a',
    display: 'flex',
    flexDirection: 'column',
  },
  topAdBanner: {
    backgroundColor: '#f0fdfa',
    borderBottom: '1px solid #ccfbf1',
    padding: '10px 24px',
    color: '#115e59',
  },
  adBannerInner: {
    maxWidth: '1240px',
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '12px',
    fontSize: '0.86rem',
    flexWrap: 'wrap',
  },
  adBadge: {
    backgroundColor: '#0f766e',
    color: '#ffffff',
    fontSize: '0.7rem',
    fontWeight: '700',
    padding: '2px 8px',
    borderRadius: '4px',
    letterSpacing: '0.04em',
  },
  adText: {
    margin: 0,
  },
  adLink: {
    color: '#0f766e',
    fontWeight: '700',
    textDecoration: 'underline',
  },
  closeAdBtn: {
    background: 'none',
    border: 'none',
    fontSize: '1.1rem',
    cursor: 'pointer',
    color: '#0f766e',
    marginLeft: '8px',
  },
  heroSection: {
    maxWidth: '1120px',
    margin: '0 auto',
    padding: '48px 24px 56px',
  },
  heroFrame: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '40px',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '24px',
    padding: '40px',
    boxShadow: '0 20px 50px -15px rgba(15, 23, 42, 0.08)',
    marginBottom: '36px',
  },
  heroVisualCol: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #f0fdfa 0%, #f8fafc 100%)',
    border: '1px solid #ccfbf1',
    borderRadius: '20px',
    padding: '32px',
  },
  heroLogoImg: {
    width: '100%',
    maxWidth: '280px',
    height: 'auto',
    borderRadius: '16px',
    boxShadow: '0 10px 25px -5px rgba(15, 118, 110, 0.12)',
    objectFit: 'contain',
  },
  heroTextCol: {
    textAlign: 'left',
  },
  heroPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
    padding: '6px 14px',
    borderRadius: '30px',
    fontSize: '0.82rem',
    fontWeight: '600',
    color: '#475569',
    marginBottom: '20px',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.04)',
  },
  heroPillDot: {
    width: '6px',
    height: '6px',
    borderRadius: '50%',
    backgroundColor: '#0d9488',
  },
  heroTitle: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: '2.55rem',
    fontWeight: '800',
    lineHeight: 1.18,
    letterSpacing: '-0.03em',
    color: '#0f172a',
    margin: '0 0 18px',
  },
  heroTitleGradient: {
    background: 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  heroSubtitle: {
    fontSize: '1.05rem',
    color: '#475569',
    lineHeight: 1.65,
    margin: '0 0 28px',
  },
  heroButtonGroup: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: '14px',
    flexWrap: 'wrap',
  },
  statsContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '36px',
    padding: '24px 32px',
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 6px -1px rgba(15, 23, 42, 0.05)',
    flexWrap: 'wrap',
  },
  statItem: {
    textAlign: 'center',
  },
  statNumber: {
    display: 'block',
    fontSize: '1.5rem',
    fontWeight: '800',
    color: '#0f172a',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
  },
  statLabel: {
    fontSize: '0.75rem',
    fontWeight: '600',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
    marginTop: '2px',
  },
  statDivider: {
    width: '1px',
    height: '36px',
    backgroundColor: '#e2e8f0',
  },
  sectionWrapper: {
    maxWidth: '1240px',
    margin: '0 auto',
    padding: '70px 24px',
    width: '100%',
  },
  sectionHeader: {
    textAlign: 'center',
    marginBottom: '48px',
  },
  sectionTag: {
    fontSize: '0.75rem',
    fontWeight: '800',
    letterSpacing: '0.08em',
    color: '#0f766e',
    textTransform: 'uppercase',
  },
  sectionTitle: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: '2.2rem',
    fontWeight: '800',
    letterSpacing: '-0.02em',
    color: '#0f172a',
    margin: '10px 0 12px',
  },
  sectionDesc: {
    fontSize: '1.05rem',
    color: '#64748b',
    maxWidth: '620px',
    margin: '0 auto',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
    gap: '28px',
  },
  featureCard: {
    backgroundColor: '#ffffff',
    borderRadius: '16px',
    padding: '36px 32px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 2px 4px rgba(15, 23, 42, 0.03)',
    display: 'flex',
    flexDirection: 'column',
  },
  featureIconBox: {
    width: '48px',
    height: '48px',
    borderRadius: '12px',
    backgroundColor: '#f0fdfa',
    border: '1px solid #ccfbf1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '20px',
  },
  featureCardTitle: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: '1.3rem',
    fontWeight: '700',
    color: '#0f172a',
    margin: '0 0 12px',
    letterSpacing: '-0.01em',
  },
  featureCardText: {
    fontSize: '0.95rem',
    color: '#475569',
    lineHeight: 1.6,
    margin: '0 0 24px',
    flexGrow: 1,
  },
  featureFooterLink: {
    marginTop: 'auto',
  },
  linkAccent: {
    color: '#0f766e',
    fontWeight: '600',
    fontSize: '0.88rem',
  },
  workflowSection: {
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e2e8f0',
    borderBottom: '1px solid #e2e8f0',
  },
  stepsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px',
  },
  stepCard: {
    padding: '28px',
    borderRadius: '14px',
    backgroundColor: '#f8fafc',
    border: '1px solid #e2e8f0',
  },
  stepBadge: {
    fontSize: '1.8rem',
    fontWeight: '900',
    color: '#0d9488',
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    marginBottom: '10px',
  },
  stepTitle: {
    fontSize: '1.15rem',
    fontWeight: '700',
    color: '#0f172a',
    margin: '0 0 8px',
  },
  stepText: {
    fontSize: '0.92rem',
    color: '#64748b',
    lineHeight: 1.55,
    margin: 0,
  },
  sponsorSection: {
    maxWidth: '1240px',
    margin: '0 auto',
    padding: '60px 24px',
    width: '100%',
  },
  sponsorCard: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    padding: '36px 44px',
    border: '1px solid #cbd5e1',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.05)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '24px',
    flexWrap: 'wrap',
  },
  sponsorContent: {
    flex: '1 1 400px',
  },
  sponsorBadge: {
    fontSize: '0.72rem',
    fontWeight: '800',
    letterSpacing: '0.06em',
    color: '#0f766e',
    textTransform: 'uppercase',
    marginBottom: '6px',
  },
  sponsorTitle: {
    fontFamily: '"Plus Jakarta Sans", sans-serif',
    fontSize: '1.4rem',
    fontWeight: '800',
    color: '#0f172a',
    margin: '0 0 8px',
  },
  sponsorText: {
    fontSize: '0.94rem',
    color: '#475569',
    lineHeight: 1.5,
    margin: 0,
  },
  sponsorAction: {
    flexShrink: 0,
  },
  footer: {
    backgroundColor: '#ffffff',
    borderTop: '1px solid #e2e8f0',
    padding: '48px 24px 32px',
    marginTop: 'auto',
  },
  footerInner: {
    maxWidth: '1240px',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '24px',
    flexWrap: 'wrap',
    paddingBottom: '32px',
    borderBottom: '1px solid #f1f5f9',
  },
  footerMuted: {
    fontSize: '0.88rem',
    color: '#64748b',
    maxWidth: '360px',
    margin: 0,
  },
  footerNav: {
    display: 'flex',
    gap: '24px',
    flexWrap: 'wrap',
  },
  footerLink: {
    color: '#475569',
    fontSize: '0.88rem',
    fontWeight: '500',
  },
  footerBottom: {
    maxWidth: '1240px',
    margin: '24px auto 0',
    fontSize: '0.8rem',
    color: '#94a3b8',
    textAlign: 'center',
  },
};