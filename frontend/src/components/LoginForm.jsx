import { useState } from "react";
import "./LoginForm.css";
import TrackOrder from "./TrackOrder";

const TEST_ACCOUNTS = [
  { role: "Admin", username: "admin", password: "password123" },
  { role: "Customer", username: "customer", password: "customer123" },
  { role: "User", username: "user", password: "user123" },
];

const STEPS = ["Received", "Washing", "Drying", "Ready"];

const BUBBLES = [
  { left: "8%", size: 22, delay: "0s", dur: "14s" },
  { left: "20%", size: 40, delay: "3s", dur: "18s" },
  { left: "34%", size: 16, delay: "6s", dur: "12s" },
  { left: "48%", size: 30, delay: "1s", dur: "16s" },
  { left: "62%", size: 18, delay: "8s", dur: "13s" },
  { left: "74%", size: 44, delay: "4s", dur: "20s" },
  { left: "88%", size: 26, delay: "7s", dur: "15s" },
];

function WashingMachine() {
  return (
    <svg
      className="lt-machine"
      viewBox="0 0 200 220"
      role="img"
      aria-label="Washing machine illustration"
    >
      <rect
        x="10"
        y="10"
        width="180"
        height="200"
        rx="22"
        fill="#ffffff"
        opacity="0.95"
      />
      <rect x="10" y="10" width="180" height="46" rx="22" fill="#e3f4f8" />
      <rect x="10" y="40" width="180" height="16" fill="#e3f4f8" />
      <circle cx="42" cy="33" r="9" fill="#0e8fa3" />
      <circle cx="72" cy="33" r="9" fill="#7cc9d6" />
      <rect x="110" y="26" width="64" height="14" rx="7" fill="#ffffff" />
      <circle cx="100" cy="128" r="62" fill="#cfeaf0" />
      <circle cx="100" cy="128" r="52" fill="#0e8fa3" />
      <clipPath id="lt-drum">
        <circle cx="100" cy="128" r="52" />
      </clipPath>
      <g clipPath="url(#lt-drum)">
        <path
          className="lt-wave"
          d="M-60 128 Q-40 114 -20 128 T20 128 T60 128 T100 128 T140 128 T180 128 T220 128 V200 H-60 Z"
          fill="#7fd6e4"
          opacity="0.85"
        />
        <circle cx="82" cy="140" r="6" fill="#ffffff" opacity="0.8" />
        <circle cx="116" cy="150" r="9" fill="#ffffff" opacity="0.7" />
        <circle cx="104" cy="122" r="4" fill="#ffffff" opacity="0.8" />
      </g>
      <path
        d="M62 100 A52 52 0 0 1 98 78"
        stroke="#ffffff"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
        opacity="0.6"
      />
    </svg>
  );
}

export default function LoginForm({ onSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [tracking, setTracking] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth.php", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Login failed");
      }
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function fillTestAccount(account) {
    setUsername(account.username);
    setPassword(account.password);
    setError("");
  }

  return (
    <div className="lt-page">
      {/* Left: laundry-themed brand panel */}
      <aside className="lt-brand" aria-hidden="true">
        <div className="lt-bubbles">
          {BUBBLES.map((b, i) => (
            <span
              key={i}
              style={{
                left: b.left,
                width: b.size,
                height: b.size,
                animationDelay: b.delay,
                animationDuration: b.dur,
              }}
            />
          ))}
        </div>

        <div className="lt-brand-inner">
          <div className="lt-logo">
            <span className="lt-logo-mark">
              <svg
                width="24"
                height="24"
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {/* machine body */}
                <rect x="5" y="3" width="22" height="26" rx="5" />
                {/* control panel line */}
                <line x1="5" y1="10" x2="27" y2="10" />
                {/* knob */}
                <circle
                  cx="10.5"
                  cy="6.5"
                  r="0.9"
                  fill="currentColor"
                  stroke="none"
                />
                {/* drum */}
                <circle cx="16" cy="19" r="6" />
                {/* water wave */}
                <path d="M11.5 19c1.4-1.8 2.8-1.8 4.5 0s3.1 1.8 4.5 0" />
              </svg>
            </span>
            <span className="lt-logo-text">
              LabaTrack: Laundry Order Tracker
            </span>
          </div>

          <WashingMachine />

          <h2>Every load, tracked from drop-off to pick-up.</h2>
          <p>
            Manage laundry orders, update their status and keep customers in the
            loop.
          </p>

          <ol className="lt-steps">
            {STEPS.map((s, i) => (
              <li key={s}>
                <span className="lt-step-dot">{i + 1}</span>
                <span className="lt-step-label">{s}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>

      {/* Right: sign-in form */}
      <main className="lt-form-side">
        <div className="lt-card">
          <header className="lt-header">
            <h1>Welcome!</h1>
            <p>Sign in to manage your laundry orders.</p>
          </header>
      
          <form onSubmit={handleSubmit} className="lt-form">
            <div className="lt-field">
              <label htmlFor="lt-username">Username</label>
              <input
                id="lt-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                autoFocus
                required
              />
            </div>

            <div className="lt-field">
              <label htmlFor="lt-password">Password</label>
              <div className="lt-password-wrap">
                <input
                  id="lt-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="lt-toggle"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <div role="alert" aria-live="polite">
              {error && <p className="lt-error">{error}</p>}
            </div>

            <button type="submit" className="lt-submit" disabled={submitting}>
              {submitting ? "Signing in…" : "Sign In"}
            </button>
          </form>

          <details className="lt-test">
            <summary>Test accounts (sample data)</summary>
            <p className="lt-hint">Tap an account to fill the form.</p>
            <ul>
              {TEST_ACCOUNTS.map((acc) => (
                <li key={acc.username}>
                  <button
                    type="button"
                    className="lt-account"
                    onClick={() => fillTestAccount(acc)}
                  >
                    <span className="lt-account-role">{acc.role}</span>
                    <code>
                      {acc.username} / {acc.password}
                    </code>
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </main>
    </div>
  );
}
