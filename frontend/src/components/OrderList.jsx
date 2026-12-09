// frontend/src/components/OrdersList.jsx
import { useCallback, useEffect, useState } from 'react';
import { api, formatRuleError } from '../api';

const ORDER_STATUSES = ['received', 'washing', 'drying', 'ready', 'claimed'];

function extractList(data, keys = ['orders', 'data', 'items']) {
  if (Array.isArray(data)) return data;
  for (const k of keys) {
    if (Array.isArray(data?.[k])) return data[k];
  }
  return [];
}

function extractRecord(data, keys = ['order', 'data', 'item']) {
  if (!data || typeof data !== 'object') return null;
  for (const k of keys) {
    if (data[k] && typeof data[k] === 'object' && !Array.isArray(data[k])) return data[k];
  }
  return data.id !== undefined ? data : null;
}

function isServiceInactive(svc) {
  return svc?.status === 'inactive' || svc?.is_active === 0 || svc?.is_active === false;
}

function isOrderPaid(order) {
  return (
    order?.is_paid === true ||
    order?.is_paid === 1 ||
    String(order?.payment_status || '').toLowerCase() === 'paid'
  );
}

export default function OrdersList({ user }) {
  const [orders, setOrders] = useState([]);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [errorStatus, setErrorStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [quantity, setQuantity] = useState('1');

  const [editingId, setEditingId] = useState(null);
  const [editStatus, setEditStatus] = useState('received');
  const [editPaid, setEditPaid] = useState(false);
  const [editNotes, setEditNotes] = useState('');

  const [expandedLogsOrderId, setExpandedLogsOrderId] = useState(null);
  const [logsByOrderId, setLogsByOrderId] = useState({});

  function recordError(err, fallback) {
    setErrorStatus(err?.status || null);
    setError(formatRuleError(err, fallback));
  }

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    setErrorStatus(null);
    try {
      const [ordersData, servicesData] = await Promise.all([
        api.get('/api/orders.php'),
        api.get('/api/services.php').catch(() => []),
      ]);
      const orderList = extractList(ordersData, ['orders', 'data', 'items']);
      const serviceList = extractList(servicesData, ['services', 'data', 'items']);

      setOrders(orderList);
      setServices(serviceList);

      // Seed status_logs map if orders already include status_logs arrays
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
        const firstActive = serviceList.find((s) => !isServiceInactive(s)) || serviceList[0];
        setServiceId(String(firstActive.id));
      }
    } catch (err) {
      recordError(err, 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, [serviceId]);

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
      const rec = extractRecord(detail, ['order', 'data', 'item']);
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
    if (!customerName.trim()) return;
    setSaving(true);
    setError('');
    setErrorStatus(null);
    try {
      const res = await api.post('/api/orders.php', {
        customer_name: customerName.trim(),
        service_id: serviceId ? Number(serviceId) : null,
        quantity: Number(quantity) || 1,
      });
      setCustomerName('');
      setQuantity('1');

      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else {
        const created = extractRecord(res, ['order', 'data', 'item']);
        if (created) {
          setOrders((prev) => [created, ...prev]);
          if (Array.isArray(created.status_logs)) {
            setLogsByOrderId((prev) => ({ ...prev, [created.id]: created.status_logs }));
          }
        } else {
          await loadOrders();
        }
      }
    } catch (err) {
      recordError(err, 'Failed to create order.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(order) {
    setEditingId(order.id);
    setEditStatus(order.status || 'received');
    setEditPaid(isOrderPaid(order));
    setEditNotes(order.notes || order.remarks || '');
  }

  async function handleUpdate(e, id) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setErrorStatus(null);
    try {
      const res = await api.put(`/api/orders.php?id=${id}`, {
        id,
        status: editStatus,
        payment_status: editPaid ? 'paid' : 'unpaid',
        is_paid: editPaid,
        notes: editNotes,
      });
      setEditingId(null);

      const updated = extractRecord(res, ['order', 'data', 'item']);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else if (updated) {
        setOrders((prev) => prev.map((item) => (item.id === id ? { ...item, ...updated } : item)));
      } else {
        setOrders((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: editStatus,
                  payment_status: editPaid ? 'paid' : 'unpaid',
                  is_paid: editPaid,
                  notes: editNotes,
                }
              : item
          )
        );
      }
      await refreshLogsForOrder(id, updated?.status_logs || res?.status_logs);
    } catch (err) {
      recordError(err, 'Failed to update order.');
    } finally {
      setSaving(false);
    }
  }

  async function handleClaimOrder(order) {
    setSaving(true);
    setError('');
    setErrorStatus(null);
    try {
      const res = await api.put(`/api/orders.php?id=${order.id}`, {
        id: order.id,
        action: 'claim',
        status: 'claimed',
      });
      const updated = extractRecord(res, ['order', 'data', 'item']);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else if (updated) {
        setOrders((prev) => prev.map((item) => (item.id === order.id ? { ...item, ...updated } : item)));
      } else {
        setOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, status: 'claimed' } : item))
        );
      }
      await refreshLogsForOrder(order.id, updated?.status_logs || res?.status_logs);
    } catch (err) {
      recordError(err, 'Unable to claim order.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this order?')) return;
    setSaving(true);
    setError('');
    setErrorStatus(null);
    try {
      const res = await api.del(`/api/orders.php?id=${id}`);
      if (Array.isArray(res?.orders)) {
        setOrders(res.orders);
      } else {
        setOrders((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      recordError(err, 'Failed to delete order.');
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
    return <p style={styles.status}>Loading...</p>;
  }

  if (error && orders.length === 0) {
    return (
      <div style={styles.errorBox}>
        <p style={{ margin: '0 0 0.5rem' }}>
          {errorStatus ? `[${errorStatus}] ` : ''}
          {error}
        </p>
        <button type="button" onClick={loadOrders} style={styles.retryBtn}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      {error && (
        <div style={{ ...styles.errorBox, marginBottom: '0.75rem' }} role="alert">
          <p style={{ margin: 0 }}>
            <strong>{errorStatus ? `HTTP ${errorStatus}: ` : 'Rule Notice: '}</strong>
            {error}
          </p>
        </div>
      )}

      {/* Create Order Form */}
      <form onSubmit={handleCreate} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <input
          type="text"
          placeholder="Customer / boarder name"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          required
        />
        {services.length > 0 && (
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((svc) => {
              const inactive = isServiceInactive(svc);
              return (
                <option key={svc.id} value={svc.id}>
                  {svc.name || svc.service_name} — PHP {Number(svc.price ?? svc.rate ?? 0).toFixed(2)}
                  {inactive ? ' (Inactive)' : ''}
                </option>
              );
            })}
          </select>
        )}
        <input
          type="number"
          step="0.1"
          min="0.1"
          placeholder="Qty / kg"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          style={{ width: '90px' }}
          required
        />
        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'New Order'}
        </button>
      </form>

      {orders.length === 0 ? (
        <p style={styles.status}>No laundry orders yet.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Claim Code</th>
              <th style={styles.th}>Customer</th>
              <th style={styles.th}>Total</th>
              <th style={styles.th}>Payment</th>
              <th style={styles.th}>Status</th>
              <th style={styles.th}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const paid = isOrderPaid(order);
              const claimed = String(order.status || '').toLowerCase() === 'claimed';
              const logs = logsByOrderId[order.id] || order.status_logs || [];

              return (
                <FragmentRow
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
                  editNotes={editNotes}
                  setEditNotes={setEditNotes}
                  saving={saving}
                  user={user}
                  onStartEdit={() => startEdit(order)}
                  onCancelEdit={() => setEditingId(null)}
                  onSaveEdit={(e) => handleUpdate(e, order.id)}
                  onClaim={() => handleClaimOrder(order)}
                  onDelete={() => handleDelete(order.id)}
                  onToggleLogs={() => toggleLogs(order)}
                />
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

function FragmentRow({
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
  editNotes,
  setEditNotes,
  saving,
  user,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onClaim,
  onDelete,
  onToggleLogs,
}) {
  return (
    <>
      <tr>
        <td style={styles.td}><code>{order.claim_code || order.code || `#${order.id}`}</code></td>
        <td style={styles.td}>{order.customer_name || order.customer || '-'}</td>
        <td style={styles.td}>PHP {Number(order.total_amount ?? order.total ?? 0).toFixed(2)}</td>
        <td style={styles.td}>{paid ? 'Paid' : 'Unpaid'}</td>
        <td style={styles.td}>
          {isEditing ? (
            <form onSubmit={onSaveEdit} style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <label style={{ fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                <input
                  type="checkbox"
                  checked={editPaid}
                  onChange={(e) => setEditPaid(e.target.checked)}
                />
                Paid
              </label>
              <input
                type="text"
                placeholder="Notes"
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                style={{ width: '120px' }}
              />
              <button type="submit" disabled={saving}>Save</button>
              <button type="button" onClick={onCancelEdit}>Cancel</button>
            </form>
          ) : (
            order.status || 'received'
          )}
        </td>
        <td style={styles.td}>
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            {!isEditing && (
              <button type="button" onClick={onStartEdit}>
                Edit
              </button>
            )}
            <button
              type="button"
              disabled={saving || claimed}
              onClick={onClaim}
              title={claimed ? 'Already claimed' : 'Mark order as claimed (requires ready + paid)'}
            >
              {claimed ? 'Claimed' : 'Claim'}
            </button>
            <button type="button" onClick={onToggleLogs}>
              {isLogsOpen ? 'Hide Logs' : 'Logs'}
            </button>
            {user?.role === 'admin' && (
              <button type="button" disabled={saving} onClick={onDelete}>
                Delete
              </button>
            )}
          </div>
        </td>
      </tr>
      {isLogsOpen && (
        <tr>
          <td colSpan={6} style={{ ...styles.td, backgroundColor: '#f8fafc' }}>
            <strong style={{ fontSize: '0.82rem', color: '#334155' }}>Status History (`status_logs`):</strong>
            {logs.length === 0 ? (
              <p style={{ margin: '0.25rem 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                No status log entries returned for this order.
              </p>
            ) : (
              <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem', fontSize: '0.82rem', color: '#1e293b' }}>
                {logs.map((entry, idx) => (
                  <li key={entry.id ?? idx}>
                    <strong>{entry.status || entry.to_status}</strong>
                    {entry.changed_at || entry.created_at ? ` — ${entry.changed_at || entry.created_at}` : ''}
                    {entry.notes ? ` (${entry.notes})` : ''}
                  </li>
                ))}
              </ul>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

const styles = {
  status: { margin: 0, color: '#475569', fontSize: '0.95rem' },
  errorBox: {
    padding: '0.85rem 1rem',
    borderRadius: '6px',
    backgroundColor: '#fef2f2',
    border: '1px solid #fecaca',
    color: '#b91c1c',
    fontSize: '0.9rem',
  },
  retryBtn: {
    padding: '0.35rem 0.75rem',
    borderRadius: '5px',
    border: '1px solid #fca5a5',
    backgroundColor: '#ffffff',
    color: '#991b1b',
    cursor: 'pointer',
    fontWeight: 500,
  },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' },
  th: { textAlign: 'left', padding: '0.55rem', borderBottom: '1px solid #e2e8f0', color: '#475569' },
  td: { padding: '0.55rem', borderBottom: '1px solid #f1f5f9', color: '#0f172a', verticalAlign: 'top' },
};