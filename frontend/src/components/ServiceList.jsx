// frontend/src/components/ServicesList.jsx
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';

// [SPOT 1A] Helper functions above the component
function extractList(data) {
  if (Array.isArray(data)) return data;
  return data?.services || data?.data || data?.items || [];
}

function extractRecord(data) {
  if (!data || typeof data !== 'object') return null;
  if (data.service && typeof data.service === 'object') return data.service;
  if (data.data && typeof data.data === 'object' && !Array.isArray(data.data)) return data.data;
  return data.id !== undefined ? data : null;
}

// [SPOT 1B] Accept { user } prop
export default function ServicesList({ user }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // [SPOT 2] Add CRUD state hooks right here
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kg');
  const [price, setPrice] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', unit: 'kg', price: '', status: 'active' });

  const isAdmin = user?.role === 'admin';

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/api/services.php');
      setServices(extractList(data));
    } catch (err) {
      setError(err.message || 'Failed to load services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  // [SPOT 3] Insert handleCreate, startEdit, handleUpdate, and handleDelete here
  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim() || price === '') return;
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/api/services.php', {
        name: name.trim(),
        unit: unit.trim() || 'kg',
        price: Number(price),
      });
      setName('');
      setPrice('');
      if (Array.isArray(res?.services)) {
        setServices(res.services);
      } else {
        const created = extractRecord(res);
        if (created) setServices((prev) => [...prev, created]);
        else await loadServices();
      }
    } catch (err) {
      setError(err.message || 'Failed to add service.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(svc) {
    setEditingId(svc.id);
    setEditForm({
      name: svc.name || svc.service_name || '',
      unit: svc.unit || 'kg',
      price: String(svc.price ?? svc.rate ?? ''),
      status: svc.status || (svc.is_active === 0 ? 'inactive' : 'active'),
    });
  }

  async function handleUpdate(e, id) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.put(`/api/services.php?id=${id}`, {
        id,
        name: editForm.name.trim(),
        unit: editForm.unit.trim() || 'kg',
        price: Number(editForm.price),
        status: editForm.status,
      });
      setEditingId(null);
      if (Array.isArray(res?.services)) {
        setServices(res.services);
      } else {
        const updated = extractRecord(res);
        if (updated) {
          setServices((prev) => prev.map((item) => (item.id === id ? { ...item, ...updated } : item)));
        } else {
          await loadServices();
        }
      }
    } catch (err) {
      setError(err.message || 'Failed to update service.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this service?')) return;
    setSaving(true);
    setError('');
    try {
      const res = await api.del(`/api/services.php?id=${id}`);
      if (Array.isArray(res?.services)) {
        setServices(res.services);
      } else {
        setServices((prev) => prev.filter((item) => item.id !== id));
      }
    } catch (err) {
      setError(err.message || 'Failed to delete service.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p style={styles.status}>Loading...</p>;
  }

  if (error && services.length === 0) {
    return (
      <div style={styles.errorBox}>
        <p style={{ margin: '0 0 0.5rem' }}>Error: {error}</p>
        <button type="button" onClick={loadServices} style={styles.retryBtn}>
          Retry
        </button>
      </div>
    );
  }

  if (services.length === 0 && !isAdmin) {
    return <p style={styles.status}>No services found.</p>;
  }

  // [SPOT 4] Add Add-Service form above table + Edit/Delete buttons in table rows
  return (
    <div>
      {error && (
        <div style={{ ...styles.errorBox, marginBottom: '0.75rem' }}>
          <p style={{ margin: 0 }}>Error: {error}</p>
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleCreate} style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
          <input
            type="text"
            placeholder="Service name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Unit (kg)"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            style={{ width: '80px' }}
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            style={{ width: '110px' }}
            required
          />
          <button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Add Service'}
          </button>
        </form>
      )}

      {services.length === 0 ? (
        <p style={styles.status}>No services found.</p>
      ) : (
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}>Service</th>
              <th style={styles.th}>Unit</th>
              <th style={styles.th}>Price</th>
              <th style={styles.th}>Status</th>
              {isAdmin && <th style={styles.th}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {services.map((svc) => (
              <tr key={svc.id ?? svc.name}>
                {editingId === svc.id ? (
                  <td colSpan={isAdmin ? 5 : 4} style={styles.td}>
                    <form onSubmit={(e) => handleUpdate(e, svc.id)} style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <input
                        type="text"
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        required
                      />
                      <input
                        type="text"
                        value={editForm.unit}
                        onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                        style={{ width: '75px' }}
                      />
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={editForm.price}
                        onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                        style={{ width: '100px' }}
                        required
                      />
                      <select
                        value={editForm.status}
                        onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                      >
                        <option value="active">active</option>
                        <option value="inactive">inactive</option>
                      </select>
                      <button type="submit" disabled={saving}>Save</button>
                      <button type="button" onClick={() => setEditingId(null)}>Cancel</button>
                    </form>
                  </td>
                ) : (
                  <>
                    <td style={styles.td}>{svc.name || svc.service_name}</td>
                    <td style={styles.td}>{svc.unit || 'kg'}</td>
                    <td style={styles.td}>PHP {Number(svc.price ?? svc.rate ?? 0).toFixed(2)}</td>
                    <td style={styles.td}>{svc.status || (svc.is_active === 0 ? 'Inactive' : 'Active')}</td>
                    {isAdmin && (
                      <td style={styles.td}>
                        <button type="button" onClick={() => startEdit(svc)} style={{ marginRight: '0.4rem' }}>
                          Edit
                        </button>
                        <button type="button" disabled={saving} onClick={() => handleDelete(svc.id)}>
                          Delete
                        </button>
                      </td>
                    )}
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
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
  td: { padding: '0.55rem', borderBottom: '1px solid #f1f5f9', color: '#0f172a' },
};