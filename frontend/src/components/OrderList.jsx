// frontend/src/components/OrdersList.jsx
import { useCallback, useEffect, useState } from "react";
import { api, formatRuleError } from "../api";
import "./LaundryPanels.css";

const ORDER_STATUSES = [
  "received",
  "washing",
  "drying",
  "folding",
  "ready",
  "claimed",
];

function extractList(data, keys = ["orders", "data", "items"]) {
  if (Array.isArray(data)) return data;
  for (const k of keys) {
    if (Array.isArray(data?.[k])) return data[k];
  }
  return [];
}

function extractRecord(data, keys = ["order", "data", "item"]) {
  if (!data || typeof data !== "object") return null;
  for (const k of keys) {
    if (data[k] && typeof data[k] === "object" && !Array.isArray(data[k]))
      return data[k];
  }
  return data.id !== undefined ? data : null;
}

function isServiceInactive(svc) {
  return (
    svc?.status === "inactive" ||
    svc?.is_active === 0 ||
    svc?.is_active === false
  );
}

function isOrderPaid(order) {
  return (
    order?.is_paid === true ||
    order?.is_paid === 1 ||
    String(order?.payment_status || "").toLowerCase() === "paid"
  );
}

function statusOf(order) {
  return String(order?.status || "received").toLowerCase();
}

export default function OrdersList({ user }) {
  const canManageOrders = user?.role === "admin" || user?.role === "staff";
  const isAdmin = user?.role === "admin";

  const [orders, setOrders] = useState([]);
  const [services, setServices] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [customerId, setCustomerId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [errorStatus, setErrorStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [weightKg, setWeightKg] = useState("1");

  const [editingId, setEditingId] = useState(null);
  const [editStatus, setEditStatus] = useState("received");
  const [editPaid, setEditPaid] = useState(false);
  const [editRemarks, setEditRemarks] = useState("");

  const [expandedLogsOrderId, setExpandedLogsOrderId] = useState(null);
  const [logsByOrderId, setLogsByOrderId] = useState({});

  const [filter, setFilter] = useState("all");

  function recordError(err, fallback) {
    setErrorStatus(err?.status || null);
    setError(formatRuleError(err, fallback));
  }

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    setErrorStatus(null);
    try {
      const [ordersData, servicesData] = await Promise.all([
        api.get("/api/orders.php"),
        canManageOrders
          ? api.get("/api/services.php").catch(() => [])
          : Promise.resolve([]),
      ]);
      const orderList = extractList(ordersData, ["orders", "data", "items"]);
      const serviceList = extractList(servicesData, [
        "services",
        "data",
        "items",
      ]);

      setOrders(orderList);
      setServices(serviceList);

      if (canManageOrders) {
        const acc = await api.get("/api/accounts.php").catch(() => ({}));
        setAccounts(Array.isArray(acc?.accounts) ? acc.accounts : []);
      }

      const initialLogs = {};
      for (const ord of orderList) {
        if (Array.isArray(ord.status_logs)) {
          initialLogs[ord.id] = ord.status_logs;
        }
      }
      if (Object.keys(initialLogs).length > 0) {
        setLogsByOrderId((prev) => ({ ...prev, ...initialLogs }));
      }

      if (serviceList.length > 0 && !serviceId) {
        const firstActive =
          serviceList.find((s) => !isServiceInactive(s)) || serviceList[0];
        setServiceId(String(firstActive.id));
      }
    } catch (err) {
      recordError(err, "Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, [canManageOrders, serviceId]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function refreshLogsForOrder(orderId, inlineLogs) {
    if (Array.isArray(inlineLogs)) {
      setLogsByOrderId((prev) => ({ ...prev, [orderId]: inlineLogs }));
      return;
    }
    try {
      const detail = await api.get(`/api/orders.php?id=${orderId}`);
      const rec = extractRecord(detail, ["order", "data", "item"]);
      const logs = rec?.status_logs || detail?.status_logs;
      if (Array.isArray(logs)) {
        setLogsByOrderId((prev) => ({ ...prev, [orderId]: logs }));
      }
    } catch {
      // Ignore secondary log fetch error if main order state already updated
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!canManageOrders || !customerName.trim()) return;
    setSaving(true);
    setError("");
    setErrorStatus(null);
    try {
      const res = await api.post("/api/orders.php", {
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim() || "09000000000",
        service_id: serviceId ? Number(serviceId) : null,
        weight_kg: Number(weightKg) || 1,
        customer_id: customerId ? Number(customerId) : null,
      });
      setCustomerId("");
      setCustomerName("");
      setCustomerPhone("");
      setWeightKg("");

      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else {
        await loadOrders();
      }
    } catch (err) {
      recordError(err, "Failed to create order.");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(order) {
    setEditingId(order.id);
    setEditStatus(order.status || "received");
    setEditPaid(isOrderPaid(order));
    setEditRemarks(order.remarks || order.notes || "");
  }

  async function handleUpdate(e, id) {
    e.preventDefault();
    if (!canManageOrders) return;
    setSaving(true);
    setError("");
    setErrorStatus(null);
    try {
      const res = await api.put(`/api/orders.php?id=${id}`, {
        id,
        status: editStatus,
        payment_status: editPaid ? "paid" : "unpaid",
        remarks: editRemarks,
      });
      setEditingId(null);

      const updated = extractRecord(res, ["order", "data", "item"]);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else if (updated) {
        setOrders((prev) =>
          prev.map((item) => (item.id === id ? { ...item, ...updated } : item)),
        );
      } else {
        setOrders((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: editStatus,
                  payment_status: editPaid ? "paid" : "unpaid",
                  remarks: editRemarks,
                }
              : item,
          ),
        );
      }
      await refreshLogsForOrder(id, updated?.status_logs || res?.status_logs);
    } catch (err) {
      recordError(err, "Failed to update order.");
    } finally {
      setSaving(false);
    }
  }

  async function handleClaimOrder(order) {
    if (!canManageOrders) return;
    setSaving(true);
    setError("");
    setErrorStatus(null);
    try {
      const res = await api.put(`/api/orders.php?id=${order.id}`, {
        id: order.id,
        action: "claim",
        status: "claimed",
      });
      const updated = extractRecord(res, ["order", "data", "item"]);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else if (updated) {
        setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id ? { ...item, ...updated } : item,
          ),
        );
      } else {
        setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id ? { ...item, status: "claimed" } : item,
          ),
        );
      }
      await refreshLogsForOrder(
        order.id,
        updated?.status_logs || res?.status_logs,
      );
    } catch (err) {
      recordError(err, "Unable to claim order.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!isAdmin || !window.confirm("Delete this order?")) return;
    setSaving(true);
    setError("");
    setErrorStatus(null);
    try {
      const res = await api.del(`/api/orders.php?id=${id}`);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else {
        setOrders((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      recordError(err, "Failed to delete order.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleLogs(order) {
    const nextId = expandedLogsOrderId === order.id ? null : order.id;
    setExpandedLogsOrderId(nextId);
    if (nextId && !logsByOrderId[order.id]) {
      await refreshLogsForOrder(order.id, order.status_logs);
    }
  }

  if (loading) {
    return (
      <div className="lt-panel">
        <p className="lt-loading">Loading orders…</p>
      </div>
    );
  }

  if (error && orders.length === 0) {
    return (
      <div className="lt-panel">
        <div className="lt-alert" role="alert">
          <p>
            {errorStatus ? `[${errorStatus}] ` : ""}
            {error}
          </p>
          <button
            type="button"
            onClick={loadOrders}
            className="lt-btn lt-btn--sm"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const counts = ORDER_STATUSES.reduce((acc, st) => {
    acc[st] = orders.filter((o) => statusOf(o) === st).length;
    return acc;
  }, {});
  const visibleOrders =
    filter === "all" ? orders : orders.filter((o) => statusOf(o) === filter);

  return (
    <div className="lt-panel">
      <div className="lt-panel-head">
        <h2>Laundry Orders</h2>
        <span className="lt-count">
          {orders.length} {orders.length === 1 ? "order" : "orders"}
        </span>
      </div>

      {error && (
        <div className="lt-alert lt-alert--row" role="alert">
          <p>
            <strong>
              {errorStatus ? `HTTP ${errorStatus}: ` : "Rule Notice: "}
            </strong>
            {error}
          </p>
          <button
            type="button"
            className="lt-alert-close"
            aria-label="Dismiss message"
            onClick={() => {
              setError("");
              setErrorStatus(null);
            }}
          >
            ×
          </button>
        </div>
      )}

      {canManageOrders && (
        <form onSubmit={handleCreate} className="lt-card-box lt-toolbar">
          <input
            type="text"
            className="lt-input"
            placeholder="Customer Name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            required
          />
          <select
            className="lt-select"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            aria-label="Customer account"
          >
            <option value="">No account (walk-in)</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.full_name} ({acc.username})
              </option>
            ))}
          </select>
          <input
            type="text"
            className="lt-input"
            placeholder="Phone (e.g. 09171234567)"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
          {services.length > 0 && (
            <select
              className="lt-select"
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
            >
              {services.map((svc) => {
                const inactive = isServiceInactive(svc);
                return (
                  <option key={svc.id} value={svc.id}>
                    {svc.name || svc.service_name} — PHP{" "}
                    {Number(svc.price_per_kg ?? svc.price ?? 0).toFixed(2)}/kg
                    {inactive ? " (Inactive)" : ""}
                  </option>
                );
              })}
            </select>
          )}
          <input
            type="number"
            className="lt-input lt-input--qty"
            step="0.1"
            min="0.1"
            placeholder="Weight (kg)"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            required
          />
          <button type="submit" className="lt-btn" disabled={saving}>
            {saving ? "Saving..." : "New Order"}
          </button>
        </form>
      )}

      {orders.length > 0 && (
        <div
          className="lt-filters"
          role="group"
          aria-label="Filter orders by status"
        >
          <button
            type="button"
            className="lt-chip"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
          >
            All<span className="lt-chip-count">{orders.length}</span>
          </button>
          {ORDER_STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              className="lt-chip"
              aria-pressed={filter === st}
              onClick={() => setFilter(st)}
              style={{ textTransform: "capitalize" }}
            >
              {st}
              <span className="lt-chip-count">{counts[st]}</span>
            </button>
          ))}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="lt-card-box">
          <p className="lt-empty">No laundry orders yet.</p>
        </div>
      ) : visibleOrders.length === 0 ? (
        <div className="lt-card-box">
          <p className="lt-empty">No {filter} orders right now.</p>
        </div>
      ) : (
        <div className="lt-order-list">
          {visibleOrders.map((order) => {
            const paid = isOrderPaid(order);
            const claimed = statusOf(order) === "claimed";
            const logs = logsByOrderId[order.id] || order.status_logs || [];

            return (
              <OrderCard
                key={order.id ?? order.claim_code}
                order={order}
                paid={paid}
                claimed={claimed}
                logs={logs}
                isEditing={editingId === order.id}
                isLogsOpen={expandedLogsOrderId === order.id}
                editStatus={editStatus}
                setEditStatus={setEditStatus}
                editPaid={editPaid}
                setEditPaid={setEditPaid}
                editRemarks={editRemarks}
                setEditRemarks={setEditRemarks}
                saving={saving}
                canManageOrders={canManageOrders}
                isAdmin={isAdmin}
                onStartEdit={() => startEdit(order)}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={(e) => handleUpdate(e, order.id)}
                onClaim={() => handleClaimOrder(order)}
                onDelete={() => handleDelete(order.id)}
                onToggleLogs={() => toggleLogs(order)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order,
  paid,
  claimed,
  logs,
  isEditing,
  isLogsOpen,
  editStatus,
  setEditStatus,
  editPaid,
  setEditPaid,
  editRemarks,
  setEditRemarks,
  saving,
  canManageOrders,
  isAdmin,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onClaim,
  onDelete,
  onToggleLogs,
}) {
  const statusKey = statusOf(order);
  const stepIndex = ORDER_STATUSES.indexOf(statusKey);
  const remarks = order.remarks || order.notes;

  return (
    <article className={`lt-order lt-order--${statusKey}`}>
      <div className="lt-order-top">
        <span className="lt-code">
          {order.claim_code || order.code || `#${order.id}`}
        </span>
        <h3 className="lt-order-customer">
          {order.customer_name || order.customer || "-"}
        </h3>
        <span className="lt-order-total">
          PHP {Number(order.total_amount ?? order.total ?? 0).toFixed(2)}
        </span>
      </div>

      {remarks && <p className="lt-order-notes">{remarks}</p>}

      <ol className="lt-track" aria-label={`Order progress: ${statusKey}`}>
        {ORDER_STATUSES.map((st, i) => (
          <li
            key={st}
            className={
              i < stepIndex ? "is-done" : i === stepIndex ? "is-current" : ""
            }
          >
            <span className="lt-track-dot" />
            <span className="lt-track-label">{st}</span>
          </li>
        ))}
      </ol>

      <div className="lt-order-bottom">
        <div className="lt-order-badges">
          <span
            className={`lt-badge ${paid ? "lt-badge--paid" : "lt-badge--unpaid"}`}
          >
            {paid ? "Paid" : "Unpaid"}
          </span>

          {isEditing && canManageOrders ? (
            <form onSubmit={onSaveEdit} className="lt-inline-form">
              <select
                className="lt-select lt-select--sm"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <label className="lt-check">
                <input
                  type="checkbox"
                  checked={editPaid}
                  onChange={(e) => setEditPaid(e.target.checked)}
                />
                Paid
              </label>
              <input
                type="text"
                className="lt-input lt-input--sm"
                placeholder="Remarks"
                value={editRemarks}
                onChange={(e) => setEditRemarks(e.target.value)}
                style={{ width: "130px" }}
              />
              <button
                type="submit"
                className="lt-btn lt-btn--sm"
                disabled={saving}
              >
                Save
              </button>
              <button
                type="button"
                className="lt-btn lt-btn--sm lt-btn--soft"
                onClick={onCancelEdit}
              >
                Cancel
              </button>
            </form>
          ) : (
            <span className={`lt-badge lt-badge--${statusKey}`}>
              {statusKey}
            </span>
          )}
        </div>

        <div className="lt-actions">
          {canManageOrders && !isEditing && (
            <button
              type="button"
              className="lt-btn lt-btn--sm lt-btn--soft"
              onClick={onStartEdit}
            >
              Edit
            </button>
          )}
          {canManageOrders && (
            <button
              type="button"
              className="lt-btn lt-btn--sm"
              disabled={saving || claimed}
              onClick={onClaim}
              title={
                claimed
                  ? "Already claimed"
                  : "Mark order as claimed (requires ready + paid)"
              }
            >
              {claimed ? "Claimed" : "Claim"}
            </button>
          )}
          <button
            type="button"
            className="lt-btn lt-btn--sm lt-btn--soft"
            onClick={onToggleLogs}
          >
            {isLogsOpen ? "Hide Logs" : "Logs"}
          </button>
          {isAdmin && (
            <button
              type="button"
              className="lt-btn lt-btn--sm lt-btn--danger"
              disabled={saving}
              onClick={onDelete}
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {isLogsOpen && (
        <div className="lt-order-logs">
          <span className="lt-logs-title">Status history</span>
          {logs.length === 0 ? (
            <p className="lt-logs-empty">
              No status log entries returned for this order.
            </p>
          ) : (
            <ul className="lt-logs">
              {logs.map((entry, idx) => (
                <li key={entry.id ?? idx}>
                  <strong>
                    {entry.new_status || entry.status || entry.to_status}
                  </strong>
                  {entry.changed_at || entry.created_at
                    ? ` — ${entry.changed_at || entry.created_at}`
                    : ""}
                  {entry.remarks || entry.notes
                    ? ` (${entry.remarks || entry.notes})`
                    : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
}