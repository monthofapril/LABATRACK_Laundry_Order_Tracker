import { useEffect, useState } from "react";
import { api, setUnauthorizedHandler } from "./api.js";
import AppHeader from "./components/AppHeader.jsx";
import LoginForm from "./components/LoginForm.jsx";
import OrderList from "./components/OrderList.jsx";
import ServiceList from "./components/ServiceList.jsx";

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
          onSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setActiveTab("orders");
          }}
          onLoginSuccess={(loggedInUser) => {
            setUser(loggedInUser);
            setActiveTab("orders");
          }}
        />
      </>
    );
  }

  const isAdmin = user.role === "admin";

  const tabs = [
    { id: "orders", label: "Orders" },
    ...(isAdmin ? [{ id: "services", label: "Services" }] : []),
  ];

  return (
    <main className="wrap">
      {isStaging && (
        <div className="staging">
          STAGING: this is your dev branch, not the released version
        </div>
      )}

      <AppHeader
        user={user}
        tabs={tabs}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onLogout={handleLogout}
        loggingOut={loggingOut}
      />

      {activeTab === "orders" && <OrderList user={user} />}
      {activeTab === "services" && isAdmin && <ServiceList user={user} />}
    </main>
  );
}
