import { useState } from "react";

const STEPS = [
  { key: "received", label: "Received" },
  { key: "washing", label: "Washing" },
  { key: "drying", label: "Drying" },
  { key: "ready", label: "Ready" },
  { key: "claimed", label: "Claimed" },
];

export default function TrackOrder({ onBack }) {
  const [code, setCode] = useState("");
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLookup(e) {
    e.preventDefault();
    setError("");
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/track.php?code=${encodeURIComponent(code.trim())}`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Order not found");
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const stepIndex = order
    ? STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div className="lt-card">
      <header className="lt-header">
        <h1>Track your order</h1>
        <p>Enter the claim code from your receipt.</p>
      </header>

      <form onSubmit={handleLookup} className="lt-form">
        <div className="lt-field">
          <label htmlFor="lt-claim">Claim code</label>
          <input
            id="lt-claim"
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. LBT-1001"
            maxLength={20}
            autoFocus
            required
          />
        </div>

        <div role="alert" aria-live="polite">
          {error && <p className="lt-error">{error}</p>}
        </div>

        <button type="submit" className="lt-submit" disabled={loading}>
          {loading ? "Searching…" : "Track Order"}
        </button>
      </form>

      {order && (
        <ol className="lt-steps" style={{ marginTop: 24 }}>
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              style={{ fontWeight: i <= stepIndex ? 700 : 400, opacity: i <= stepIndex ? 1 : 0.5 }}
            >
              <span className="lt-step-dot">{i + 1}</span>
              <span className="lt-step-label">{s.label}</span>
            </li>
          ))}
        </ol>
      )}

      <button type="button" className="lt-toggle" onClick={onBack} style={{ marginTop: 16 }}>
        ← Back to sign in
      </button>
    </div>
  );
}