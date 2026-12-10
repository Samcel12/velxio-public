import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';

export const RegisterPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { register, isLoading, error, clearError } = useAuthStore();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const from = location.state?.from?.pathname || '/editor';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      // Error handled by store
      return;
    }
    try {
      await register(email, username, password);
      navigate(from, { replace: true });
    } catch {
      // Error handled by store
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>{t('auth.register.title')}</h1>
        <p style={styles.subtitle}>{t('auth.register.subtitle')}</p>

        {error && (
          <div style={styles.error} onClick={clearError}>
            {error}
            <button onClick={clearError} style={styles.errorClose}>×</button>
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="email" style={styles.label}>
              {t('auth.register.email')}
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t('auth.register.emailPlaceholder')}
              style={styles.input}
              required
              autoComplete="email"
              disabled={isLoading}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="username" style={styles.label}>
              {t('auth.register.username')}
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('auth.register.usernamePlaceholder')}
              style={styles.input}
              required
              autoComplete="username"
              disabled={isLoading}
              minLength={3}
              maxLength={100}
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="password" style={styles.label}>
              {t('auth.register.password')}
            </label>
            <div style={styles.passwordWrapper}>
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('auth.register.passwordPlaceholder')}
                style={styles.input}
                required
                autoComplete="new-password"
                disabled={isLoading}
                minLength={8}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={styles.toggleButton}
                disabled={isLoading}
              >
                {showPassword ? t('auth.register.hide') : t('auth.register.show')}
              </button>
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="confirmPassword" style={styles.label}>
              {t('auth.register.confirmPassword')}
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder={t('auth.register.confirmPasswordPlaceholder')}
              style={styles.input}
              required
              autoComplete="new-password"
              disabled={isLoading}
            />
          </div>

          <button type="submit" disabled={isLoading} style={styles.submitButton}>
            {isLoading ? t('auth.register.loading') : t('auth.register.submit')}
          </button>
        </form>

        <div style={styles.divider}>
          <span>{t('auth.register.or')}</span>
        </div>

        <button
          onClick={() => navigate('/login', { state: { from } })}
          style={styles.loginLink}
        >
          {t('auth.register.hasAccount')}
        </button>
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--wb-1)',
    padding: '1rem',
  },
  card: {
    background: 'var(--wb-3)',
    border: '1px solid var(--wb-7)',
    borderRadius: 12,
    padding: '2.5rem',
    width: '100%',
    maxWidth: 420,
    boxShadow: '0 8px 32px rgba(0,0,0,0.3)',
  },
  title: {
    margin: '0 0 0.5rem',
    fontSize: 24,
    fontWeight: 700,
    color: 'var(--wb-12)',
    textAlign: 'center',
  },
  subtitle: {
    margin: '0 0 2rem',
    fontSize: 14,
    color: 'var(--wb-10)',
    textAlign: 'center',
  },
  error: {
    background: 'var(--color-feedback-error-soft)',
    border: '1px solid var(--color-feedback-error-border)',
    borderRadius: 8,
    color: 'var(--color-feedback-error)',
    padding: '12px 16px',
    marginBottom: '1.5rem',
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    cursor: 'pointer',
  },
  errorClose: {
    background: 'none',
    border: 'none',
    color: 'inherit',
    fontSize: 18,
    lineHeight: 1,
    cursor: 'pointer',
    padding: '0 4px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '1.25rem',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: 600,
    color: 'var(--wb-12)',
  },
  input: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 8,
    padding: '12px 14px',
    fontSize: 15,
    color: 'var(--wb-12)',
    outline: 'none',
    transition: 'border-color 0.15s, box-shadow 0.15s',
  },
  passwordWrapper: {
    display: 'flex',
    gap: 8,
  },
  toggleButton: {
    background: 'var(--wb-2)',
    border: '1px solid var(--wb-7)',
    borderRadius: 8,
    padding: '0 14px',
    fontSize: 13,
    color: 'var(--wb-11)',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'background 0.15s',
  },
  submitButton: {
    marginTop: '0.5rem',
    background: '#0e639c',
    border: 'none',
    borderRadius: 8,
    color: 'var(--color-fg-on-action)',
    padding: '14px',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'background 0.15s, transform 0.05s',
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    gap: '1rem',
    marginTop: '1.5rem',
    color: 'var(--wb-9)',
    fontSize: 13,
  },
  loginLink: {
    width: '100%',
    background: 'transparent',
    border: '1px solid var(--wb-7)',
    borderRadius: 8,
    color: 'var(--wb-12)',
    padding: '12px',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.15s, border-color 0.15s',
  },
};