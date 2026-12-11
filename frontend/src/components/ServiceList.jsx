// frontend/src/components/ServicesList.jsx
import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import './LaundryPanels.css';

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

export default function ServicesList({ user }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
    return (
      <div className="lt-panel">
        <p className="lt-loading">Loading services…</p>
      </div>
    );
  }

  if (error && services.length === 0) {
    return (
      <div className="lt-panel">
        <div className="lt-alert" role="alert">
          <p>Error: {error}</p>
          <button type="button" onClick={loadServices} className="lt-btn lt-btn--sm">
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (services.length === 0 && !isAdmin) {
    return (
      <div className="lt-panel">
        <div className="lt-card-box">
          <p className="lt-empty">No services found.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="lt-panel">
      <div className="lt-panel-head">
        <h2>Laundry Services</h2>
        <span className="lt-count">
          {services.length} {services.length === 1 ? 'service' : 'services'}
        </span>
      </div>

      {error && (
        <div className="lt-alert" role="alert">
          <p>Error: {error}</p>
        </div>
      )}

      {isAdmin && (
        <form onSubmit={handleCreate} className="lt-card-box lt-toolbar">
          <input
            type="text"
            className="lt-input"
            placeholder="Service name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <input
            type="text"
            className="lt-input lt-input--qty"
            placeholder="Unit (kg)"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
          <input
            type="number"
            className="lt-input lt-input--qty"
            step="0.01"
            min="0"
            placeholder="Price"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
          <button type="submit" className="lt-btn" disabled={saving}>
            {saving ? 'Saving...' : 'Add Service'}
          </button>
        </form>
      )}

      {services.length === 0 ? (
        <div className="lt-card-box">
          <p className="lt-empty">No services found.</p>
        </div>
      ) : (
        <div className="lt-card-box lt-table-wrap">
          <table className="lt-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Unit</th>
                <th>Price</th>
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {services.map((svc) => {
                const statusKey = String(
                  svc.status || (svc.is_active === 0 ? 'inactive' : 'active')
                ).toLowerCase();

                return (
                  <tr key={svc.id ?? svc.name}>
                    {editingId === svc.id ? (
                      <td colSpan={isAdmin ? 5 : 4}>
                        <form onSubmit={(e) => handleUpdate(e, svc.id)} className="lt-inline-form">
                          <input
                            type="text"
                            className="lt-input lt-input--sm"
                            value={editForm.name}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            required
                          />
                          <input
                            type="text"
                            className="lt-input lt-input--sm"
                            value={editForm.unit}
                            onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                            style={{ width: '80px' }}
                          />
                          <input
                            type="number"
                            className="lt-input lt-input--sm"
                            step="0.01"
                            min="0"
                            value={editForm.price}
                            onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                            style={{ width: '110px' }}
                            required
                          />
                          <select
                            className="lt-select lt-select--sm"
                            value={editForm.status}
                            onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                          >
                            <option value="active">active</option>
                            <option value="inactive">inactive</option>
                          </select>
                          <button type="submit" className="lt-btn lt-btn--sm" disabled={saving}>
                            Save
                          </button>
                          <button
                            type="button"
                            className="lt-btn lt-btn--sm lt-btn--soft"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </button>
                        </form>
                      </td>
                    ) : (
                      <>
                        <td>
                          <strong>{svc.name || svc.service_name}</strong>
                        </td>
                        <td>{svc.unit || 'kg'}</td>
                        <td className="lt-num">PHP {Number(svc.price ?? svc.rate ?? 0).toFixed(2)}</td>
                        <td>
                          <span className={`lt-badge lt-badge--${statusKey}`}>{statusKey}</span>
                        </td>
                        {isAdmin && (
                          <td>
                            <div className="lt-actions">
                              <button
                                type="button"
                                className="lt-btn lt-btn--sm lt-btn--soft"
                                onClick={() => startEdit(svc)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="lt-btn lt-btn--sm lt-btn--danger"
                                disabled={saving}
                                onClick={() => handleDelete(svc.id)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        )}
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}