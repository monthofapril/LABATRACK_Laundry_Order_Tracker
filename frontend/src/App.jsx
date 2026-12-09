import { useEffect, useState } from "react";
import { api, setUnauthorizedHandler } from "./api.js";
import OrderList from "./components/OrderList.jsx";
import ServiceList from "./components/ServiceList.jsx";
import ServicesList from "./components/ServicesList.jsx";

const isStaging = window.location.hostname.includes("-dev.");

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [activeTab, setActiveTab] = useState("orders");
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setActiveTab("orders");
    });
    let ignore = false;
    async function loadSession() {
      try {
        const data = await api.get("/api/auth.php");
        if (!ignore) setUser(data.user || data);
      } catch {
        if (!ignore) setUser(null);
      } finally {
        if (!ignore) setCheckingSession(false);
      }
    }
    loadSession();
    return () => {
      ignore = true;
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await api.del("/api/auth.php");
    } catch {
      try {
        await api.post("/api/auth.php", { action: "logout" });
      } catch {
        // Clear client session state even if already expired
      }
    } finally {
      setUser(null);
      setActiveTab("orders");
      setLoggingOut(false);
    }
  }

  if (checkingSession) {
    return (
      <main className="wrap">
        {isStaging && (
          <div className="staging">
            STAGING: this is your dev branch, not the released version
          </div>
        )}
        <p className="muted">Loading…</p>
      </main>
    );
  }

  if (!user) {
    return (
      <>
        {isStaging && (
          <div className="staging">
            STAGING: this is your dev branch, not the released version
          </div>
        )}
        <LoginForm
          onLoginSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setActiveTab("orders");
          }}
        />
      </>
    );
  }

  const isAdmin = user.role === "admin";

  return (
    <main className="wrap">
      {isStaging && (
        <div className="staging">
          STAGING: this is your dev branch, not the released version
        </div>
      )}

      <header
        className="row"
        style={{ justifyContent: "space-between", alignItems: "center" }}
      >
        <div>
          <h1>LabaTrack</h1>
          <p className="muted">
            Signed in as <strong>{user.username}</strong> ({user.role})
          </p>
        </div>
        <button type="button" onClick={handleLogout} disabled={loggingOut}>
          {loggingOut ? "Logging out…" : "Logout"}
        </button>
      </header>

      <nav className="row" style={{ gap: "0.5rem", marginBottom: "1rem" }}>
        <button
          type="button"
          className={activeTab === "orders" ? "" : "ghost"}
          onClick={() => setActiveTab("orders")}
        >
          Orders
        </button>
        {isAdmin && (
          <button
            type="button"
            className={activeTab === "services" ? "" : "ghost"}
            onClick={() => setActiveTab("services")}
          >
            Services (Admin)
          </button>
        )}
      </nav>

      {activeTab === "orders" && <OrdersList user={user} />}
      {activeTab === "services" && isAdmin && <ServicesList user={user} />}
    </main>
  );
}
