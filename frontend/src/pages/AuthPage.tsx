import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Button from '../components/button';
import AppHeader from '../components/AppHeader';
import { signInWithCognito } from '../auth/authService';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const isExpired = searchParams.get('expired') === '1';
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCognitoLogin = async () => {
    setErrorMsg('');
    setIsLoading(true);
    try {
      await signInWithCognito();
    } catch (err) {
      setIsLoading(false);
      setErrorMsg('Failed to connect to AWS Cognito. Please try again.');
      console.error(err);
    }
  };

  return (
    <div style={styles.page}>
      <AppHeader />

      <main style={styles.main}>
        <div style={styles.card}>
          <div style={styles.badge}>STAFF PORTAL</div>
          <h1 style={styles.title}>Portal Klinikal E-Ubat</h1>
          <p style={styles.subtitle}>
            Sign in or create a staff account securely using AWS Cognito to access patient transcripts, Telegram monitoring, and safety metrics.
          </p>

          {isExpired && !errorMsg && (
            <div style={{ ...styles.errorBox, backgroundColor: '#fffbeb', borderColor: '#fde68a', color: '#92400e' }}>
              Sesi AWS Cognito anda telah tamat. Sila log masuk semula.
            </div>
          )}
          {errorMsg && <div style={styles.errorBox}>{errorMsg}</div>}

          <Button
            variant="primary"
            onClick={handleCognitoLogin}
            disabled={isLoading}
            style={{
              width: '100%',
              padding: '13px 20px',
              fontSize: '0.98rem',
              fontWeight: 700,
              background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 100%)',
              border: 'none',
            }}
          >
            {isLoading ? 'Redirecting to AWS Cognito...' : 'Continue with AWS Cognito →'}
          </Button>

          <div style={styles.footerLinks}>
            <Link to="/" style={styles.backLink}>
              &larr; Back to Overview
            </Link>
          </div>

          <div style={styles.copyright}>
            &copy; {new Date().getFullYear()} Sistem Klinikal E-Ubat
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuthPage;

const styles: Record<string, React.CSSProperties> = {
  page: {
    backgroundColor: '#f8fafc',
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    fontFamily: '"Inter", sans-serif',
  },
  main: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: '20px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 20px 40px -15px rgba(15, 23, 42, 0.08)',
    padding: '40px 36px',
    maxWidth: '440px',
    width: '100%',
    textAlign: 'center',
  },
  badge: {
    display: 'inline-block',
    fontSize: '0.72rem',
    fontWeight: 800,
    letterSpacing: '0.06em',
    color: '#0f766e',
    backgroundColor: '#f0fdfa',
    border: '1px solid #ccfbf1',
    padding: '4px 12px',
    borderRadius: '999px',
    marginBottom: '16px',
  },
  title: {
    margin: '0 0 10px',
    fontSize: '1.6rem',
    fontWeight: 800,
    color: '#0f172a',
  },
  subtitle: {
    margin: '0 0 28px',
    fontSize: '0.92rem',
    color: '#64748b',
    lineHeight: 1.55,
  },
  errorBox: {
    marginBottom: '16px',
    padding: '10px 12px',
    borderRadius: '8px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    fontSize: '0.85rem',
  },
  footerLinks: {
    marginTop: '20px',
  },
  backLink: {
    color: '#0f766e',
    fontSize: '0.86rem',
    fontWeight: 600,
    textDecoration: 'none',
  },
  copyright: {
    marginTop: '24px',
    paddingTop: '16px',
    borderTop: '1px solid #f1f5f9',
    fontSize: '0.78rem',
    color: '#94a3b8',
  },
};
