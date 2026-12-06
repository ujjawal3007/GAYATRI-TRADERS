import { useCallback, useEffect, useRef, useState } from 'react';
import './App.css';

async function postJson(path, body) {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'The server could not complete your request.');
  }
  return result;
}

function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M24 42V20M24 29c-8 0-13-5-13-12 8 0 13 5 13 12Zm0-4c8 0 13-5 13-12-8 0-13 5-13 12Zm0 11c7 0 11-4 11-10-7 0-11 4-11 10Z" />
      <path d="M24 20c-5-5-5-10 0-15 5 5 5 10 0 15Z" />
    </svg>
  );
}

function getModeFromLocation() {
  const page = window.location.pathname.split('/').pop();
  if (page === 'register') return 'register';
  if (page === 'verify') return 'verify';
  if (page === 'welcome') return 'success';
  return 'login';
}

function App() {
  const [mode, setMode] = useState(getModeFromLocation);
  const [name, setName] = useState('');
  const [email, setEmail] = useState(() => window.sessionStorage.getItem('verificationEmail') || '');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [googleReady, setGoogleReady] = useState(false);
  const [googleMessage, setGoogleMessage] = useState('');
  const googleButton = useRef(null);

  const navigateTo = useCallback((nextMode, statusMessage = '') => {
    const paths = {
      login: '/account',
      register: '/account/register',
      verify: '/account/verify',
      success: '/account/welcome',
    };
    const path = paths[nextMode];
    if (path && window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setMode(nextMode);
    setError('');
    setMessage(statusMessage);
    if (nextMode === 'verify') {
      setEmail(window.sessionStorage.getItem('verificationEmail') || '');
    }
  }, []);

  const saveSignIn = useCallback((result) => {
    window.localStorage.setItem('userToken', result.token);
    window.sessionStorage.removeItem('verificationEmail');
    navigateTo('success', `You're all set${result.name ? `, ${result.name}` : ''}. You can return to the store.`);
  }, [navigateTo]);

  useEffect(() => {
    const handlePopState = () => navigateTo(getModeFromLocation());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [navigateTo]);

  useEffect(() => {
    let cancelled = false;
    let script;

    const renderGoogleButton = (clientId) => {
      if (cancelled || !googleButton.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          setBusy(true);
          setError('');
          try {
            const result = await postJson('/api/auth/google', { credential });
            saveSignIn(result);
          } catch (requestError) {
            setError(requestError.message);
          } finally {
            setBusy(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleButton.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        width: 320,
      });
      setGoogleReady(true);
    };

    fetch('/api/config', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load sign-in configuration.');
        return response.json();
      })
      .then(({ googleClientId }) => {
        if (cancelled || !googleClientId) return;
        if (window.google?.accounts?.id) {
          renderGoogleButton(googleClientId);
          return;
        }
        script = document.createElement('script');
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = () => renderGoogleButton(googleClientId);
        script.onerror = () => setGoogleMessage('Google sign-in could not be loaded. Please try again later.');
        document.head.append(script);
      })
      .catch(() => {
        if (!cancelled) setGoogleMessage('Google sign-in is currently unavailable.');
      });

    return () => {
      cancelled = true;
      if (script) {
        script.onload = null;
        script.onerror = null;
      }
    };
  }, [saveSignIn]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      if (mode === 'register') {
        const submittedEmail = email.trim();
        const result = await postJson('/api/auth/register', {
          name: name.trim(),
          contactType: 'email',
          contact: submittedEmail,
          password,
        });
        window.sessionStorage.setItem('verificationEmail', submittedEmail);
        setOtp('');
        navigateTo('verify', result.message);
      } else if (mode === 'verify') {
        const result = await postJson('/api/auth/verify-email', {
          contactType: 'email',
          contact: email.trim(),
          otp: otp.trim(),
        });
        saveSignIn(result);
      } else {
        const result = await postJson('/api/auth/login', {
          contactType: 'email',
          identifier: email.trim(),
          password,
        });
        saveSignIn(result);
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const resendCode = async () => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await postJson('/api/auth/resend-verification', {
        contactType: 'email',
        contact: email.trim(),
      });
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const isRegister = mode === 'register';
  const isVerify = mode === 'verify';
  const isSuccess = mode === 'success';
  const switchMode = (event, nextMode) => {
    event.preventDefault();
    navigateTo(nextMode);
  };

  return (
    <main className="account-page">
      <section className="account-story" aria-label="About Gayatri Traders">
        <a className="account-brand" href="/">
          <BrandMark />
          <span><strong>Gayatri</strong><small>TRADERS</small></span>
        </a>
        <div className="story-copy">
          <p className="story-eyebrow"><span /> FROM OUR FIELDS TO YOUR FAMILY</p>
          <h1>Good food<br />begins with<br /><em>good grain.</em></h1>
          <p>Carefully sourced rice, thoughtfully delivered. Sign in to make every order a little simpler.</p>
        </div>
        <div className="story-art" aria-hidden="true">
          <div className="art-sun" />
          <div className="art-field art-field-back" />
          <div className="art-field art-field-front" />
          <div className="art-bowl"><div className="art-rice" /></div>
          <span className="art-grain grain-one" />
          <span className="art-grain grain-two" />
          <span className="art-grain grain-three" />
        </div>
        <p className="story-footer">PURE RICE. HONEST SOURCING. &nbsp;·&nbsp; EST. 2001</p>
      </section>

      <section className="account-panel">
        <a className="mobile-brand" href="/"><BrandMark /><span>Gayatri <b>Traders</b></span></a>
        <div className="form-wrap">
          <a className="back-link" href="/">← <span>Back to the store</span></a>

          {isSuccess ? (
            <div className="success-content">
              <div className="success-icon" aria-hidden="true">✓</div>
              <p className="form-eyebrow">ACCOUNT READY</p>
              <h2>Welcome to<br />Gayatri Traders.</h2>
              <p className="form-description">{message}</p>
              <a className="submit-button submit-link" href="/">Continue to the store <span>→</span></a>
            </div>
          ) : (
            <>
              <p className="form-eyebrow">
                {isVerify ? 'ONE LAST STEP' : isRegister ? 'JOIN OUR COMMUNITY' : 'WELCOME BACK'}
              </p>
              <h2>
                {isVerify ? 'Check your inbox.' : isRegister ? 'Create your account.' : 'Sign in to your account.'}
              </h2>
              <p className="form-description">
                {isVerify
                  ? `We sent a 6-digit code to ${email}. Enter it below to verify your email.`
                  : isRegister
                    ? 'Create an account to order your favourite rice with ease.'
                    : 'Your trusted source for carefully selected rice.'}
              </p>

              {mode === 'login' && (
                <>
                  {googleReady && <div className="google-signin-button" ref={googleButton} />}
                  {googleMessage && <p className="google-status" role="status">{googleMessage}</p>}
                  {googleReady && <div className="form-divider"><span>or continue with email</span></div>}
                </>
              )}

              <form className="account-form" onSubmit={handleSubmit}>
                {isRegister && (
                  <label>
                    <span>Your name</span>
                    <input
                      autoComplete="name"
                      maxLength="100"
                      minLength="2"
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Enter your full name"
                      required
                      value={name}
                    />
                  </label>
                )}

                {!isVerify && (
                  <label>
                    <span>Email address</span>
                    <input
                      autoComplete="email"
                      maxLength="254"
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@example.com"
                      required
                      type="email"
                      value={email}
                    />
                  </label>
                )}

                {isVerify && (
                  <label>
                    <span>6-digit verification code</span>
                    <input
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength="6"
                      onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      pattern="[0-9]{6}"
                      placeholder="000000"
                      required
                      value={otp}
                    />
                  </label>
                )}

                {!isVerify && (
                  <label>
                    <span>Password</span>
                    <input
                      autoComplete={isRegister ? 'new-password' : 'current-password'}
                      maxLength="128"
                      minLength={isRegister ? '8' : undefined}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={isRegister ? 'At least 8 characters' : 'Enter your password'}
                      required
                      type="password"
                      value={password}
                    />
                  </label>
                )}

                {error && <p className="form-message form-error" role="alert">{error}</p>}
                {message && <p className="form-message form-info" role="status">{message}</p>}

                <button className="submit-button" disabled={busy} type="submit">
                  {busy
                    ? 'Please wait…'
                    : isVerify
                      ? 'Verify email'
                      : isRegister
                        ? 'Create account'
                        : 'Sign in'}
                  {!busy && <span aria-hidden="true">→</span>}
                </button>
              </form>

              {isVerify ? (
                <div className="verify-actions">
                  <button className="text-button" disabled={busy} onClick={resendCode} type="button">Send a new code</button>
                  <a className="text-button muted-link" href="/account/register" onClick={(event) => switchMode(event, 'register')}>Use a different email</a>
                </div>
              ) : (
                <p className="mode-switch">
                  {isRegister ? 'Already have an account?' : 'New to Gayatri Traders?'}
                  {' '}
                  <a href={isRegister ? '/account' : '/account/register'} onClick={(event) => switchMode(event, isRegister ? 'login' : 'register')}>
                    {isRegister ? 'Sign in' : 'Create an account'}
                  </a>
                </p>
              )}
            </>
          )}

          <p className="privacy-note"><span aria-hidden="true">◇</span> Your details are kept private and secure.</p>
        </div>
      </section>
    </main>
  );
}

export default App;
