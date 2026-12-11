// frontend/src/components/AppHeader.jsx
import './AppHeader.css';

function WashingMachineIcon() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="5" y="3" width="22" height="26" rx="5" />
      <line x1="5" y1="10" x2="27" y2="10" />
      <circle cx="10.5" cy="6.5" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="16" cy="19" r="6" />
      <path d="M11.5 19c1.4-1.8 2.8-1.8 4.5 0s3.1 1.8 4.5 0" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

/**
 * Props
 *  user          { username, full_name?, role }
 *  tabs          [{ id: 'orders', label: 'Orders' }, ...]
 *  activeTab     id of the selected tab
 *  onTabChange   (id) => void
 *  onLogout      () => void
 */
export default function AppHeader({
  user,
  tabs = [],
  activeTab,
  onTabChange,
  onLogout,
  loggingOut = false,
}) {
  const displayName = user?.full_name || user?.username || 'User';
  const initial = displayName.trim().charAt(0).toUpperCase() || '?';

  return (
    <header className="lt-hdr">
      <div className="lt-hdr-banner">
        <div className="lt-hdr-brand">
          <span className="lt-hdr-logo">
            <WashingMachineIcon />
          </span>
          <div>
            <h1 className="lt-hdr-title">LabaTrack</h1>
            <p className="lt-hdr-sub">Laundry Order Tracker</p>
          </div>
        </div>

        <div className="lt-hdr-user">
          <div className="lt-hdr-chip">
            <span className="lt-hdr-avatar" aria-hidden="true">
              {initial}
            </span>
            <span className="lt-hdr-who">
              <span className="lt-hdr-name">{displayName}</span>
              {user?.role && <span className="lt-hdr-role">{user.role}</span>}
            </span>
          </div>
          <button type="button" className="lt-hdr-btn" onClick={onLogout} disabled={loggingOut}>
            <LogoutIcon />
            {loggingOut ? 'Logging out…' : 'Logout'}
          </button>
        </div>
      </div>

      {tabs.length > 0 && (
        <nav className="lt-hdr-tabs" role="tablist" aria-label="Sections">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              className="lt-hdr-tab"
              aria-selected={activeTab === tab.id}
              onClick={() => onTabChange?.(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}