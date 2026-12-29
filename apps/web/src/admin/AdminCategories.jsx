import { useEffect, useState } from 'react';
import { adminCategories } from '../lib/adminApi';
import Icon from '../components/ui/Icon';

const ACCENTS = ['leaf', 'coral', 'amber', 'brand', 'ocean'];
const EMPTY_FORM = { name: '', slug: '', tagline: '', description: '', accent: 'brand' };

/** Category manager — table + inline create/edit form + cascade delete. */
export default function AdminCategories() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null); // null=closed, {}=new, {id,…}=edit
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setError('');
      setRows(await adminCategories.list());
    } catch (err) {
      setError(err.message);
    }
  };
  useEffect(() => { load(); }, []);

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const dto = {
        name: editing.name,
        tagline: editing.tagline,
        description: editing.description,
        accent: editing.accent,
        ...(editing.slug ? { slug: editing.slug } : {}),
      };
      if (editing.id) {
        await adminCategories.update(editing.id, dto);
        setNotice(`Category “${dto.name}” updated.`);
      } else {
        await adminCategories.create(dto);
        setNotice(`Category “${dto.name}” created.`);
      }
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (row) => {
    const ok = window.confirm(
      `Delete “${row.name}”?\nThis permanently removes its ${row._count?.products ?? 0} product(s) and their image records.`,
    );
    if (!ok) return;
    try {
      setError('');
      await adminCategories.remove(row.id);
      setNotice(`Category “${row.name}” deleted.`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <>
      <div className="admin-head-row">
        <h1 className="admin-title">Categories</h1>
        <button
          type="button"
          className="admin-btn admin-btn-primary"
          onClick={() => setEditing({ ...EMPTY_FORM })}
        >
          <Icon name="Plus" size={15} /> New category
        </button>
      </div>

      {error && <div className="admin-alert">{error}</div>}
      {notice && <div className="admin-notice">{notice}</div>}

      {editing && (
        <form className="admin-form-card" onSubmit={save}>
          <h2>{editing.id ? `Edit: ${editing.name}` : 'New category'}</h2>
          <div className="admin-form-grid">
            <label className="admin-field">
              <span>Name *</span>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Slug (optional — derived from name)</span>
              <input value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="auto" />
            </label>
            <label className="admin-field">
              <span>Tagline</span>
              <input value={editing.tagline} onChange={(e) => setEditing({ ...editing, tagline: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Accent</span>
              <select value={editing.accent} onChange={(e) => setEditing({ ...editing, accent: e.target.value })}>
                {ACCENTS.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
            <label className="admin-field admin-field-wide">
              <span>Description</span>
              <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </label>
          </div>
          <div className="admin-form-actions">
            <button type="button" className="admin-btn" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
              {busy ? 'Saving…' : editing.id ? 'Save changes' : 'Create category'}
            </button>
          </div>
        </form>
      )}

      {!rows ? (
        <div className="admin-boot">Loading…</div>
      ) : (
        <table className="admin-table">
          <thead>
            <tr><th>Name</th><th>Slug</th><th>Accent</th><th>Tagline</th><th>Products</th><th /></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><strong>{row.name}</strong></td>
                <td className="admin-muted">{row.slug}</td>
                <td><span className={`admin-accent admin-accent-${row.accent}`}>{row.accent}</span></td>
                <td className="admin-muted">{row.tagline || '—'}</td>
                <td>{row._count?.products ?? 0}</td>
                <td className="admin-row-actions">
                  <button type="button" className="admin-btn admin-btn-sm" onClick={() => setEditing({ ...row, slug: '' })}>
                    <Icon name="Pencil" size={13} /> Edit
                  </button>
                  <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => remove(row)}>
                    <Icon name="Trash2" size={13} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
