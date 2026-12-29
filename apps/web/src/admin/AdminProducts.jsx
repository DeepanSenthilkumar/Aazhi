import { useCallback, useEffect, useRef, useState } from 'react';
import { adminCategories, adminImages, adminProducts } from '../lib/adminApi';
import Icon from '../components/ui/Icon';

const EMPTY_FORM = { name: '', categoryId: '', origin: '', description: '', group: '', icon: '' };

/** Product manager — filterable table, create/edit form, image manager. */
export default function AdminProducts() {
  const [cats, setCats] = useState([]);
  const [data, setData] = useState(null); // { items, page, take, total }
  const [filters, setFilters] = useState({ q: '', categoryId: '', page: 1 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null);
  const [imagesFor, setImagesFor] = useState(null); // product row whose images are open
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(async (f = filters) => {
    try {
      setError('');
      setData(await adminProducts.list({ q: f.q, categoryId: f.categoryId, page: f.page }));
    } catch (err) {
      setError(err.message);
    }
  }, [filters]);

  useEffect(() => {
    (async () => {
      try { setCats(await adminCategories.list()); } catch { /* surfaced by load() */ }
    })();
  }, []);
  useEffect(() => { load(); }, [filters.q, filters.categoryId, filters.page]); // eslint-disable-line react-hooks/exhaustive-deps

  const openNew = () => setEditing({ ...EMPTY_FORM, categoryId: cats[0]?.id ?? '' });
  const openEdit = (row) => setEditing({
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    origin: row.origin ?? '',
    description: row.description ?? '',
    group: row.specs?.group ?? '',
    icon: row.specs?.icon ?? '',
  });

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const dto = {
        name: editing.name,
        categoryId: editing.categoryId,
        origin: editing.origin,
        description: editing.description,
        specs: { group: editing.group, icon: editing.icon },
      };
      if (editing.id) {
        await adminProducts.update(editing.id, dto);
        setNotice(`Product “${dto.name}” updated.`);
      } else {
        await adminProducts.create(dto);
        setNotice(`Product “${dto.name}” created — add images below.`);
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
    if (!window.confirm(`Delete “${row.name}”? Its Cloudinary images are removed too.`)) return;
    try {
      setError('');
      await adminProducts.remove(row.id);
      setNotice(`Product “${row.name}” deleted.`);
      if (imagesFor?.id === row.id) setImagesFor(null);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file || !imagesFor) return;
    setUploading(true);
    setError('');
    setNotice('');
    try {
      await adminImages.upload(imagesFor.id, file, imagesFor.name);
      setNotice(`Image uploaded for “${imagesFor.name}”.`);
      await load();
      const fresh = (await adminProducts.list({ q: imagesFor.name, page: 1 })).items.find((p) => p.id === imagesFor.id);
      if (fresh) setImagesFor(fresh);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const makePrimary = async (imageId) => {
    try {
      await adminImages.setPrimary(imageId);
      await load();
      const fresh = (await adminProducts.list({ q: imagesFor.name, page: 1 })).items.find((p) => p.id === imagesFor.id);
      if (fresh) setImagesFor(fresh);
    } catch (err) { setError(err.message); }
  };

  const removeImage = async (imageId) => {
    if (!window.confirm('Delete this image from the product and Cloudinary?')) return;
    try {
      await adminImages.remove(imageId);
      await load();
      const fresh = (await adminProducts.list({ q: imagesFor.name, page: 1 })).items.find((p) => p.id === imagesFor.id);
      setImagesFor(fresh ?? null);
    } catch (err) { setError(err.message); }
  };

  const pages = data ? Math.max(1, Math.ceil(data.total / data.take)) : 1;

  return (
    <>
      <div className="admin-head-row">
        <h1 className="admin-title">Products</h1>
        <button type="button" className="admin-btn admin-btn-primary" onClick={openNew} disabled={!cats.length}>
          <Icon name="Plus" size={15} /> New product
        </button>
      </div>

      {error && <div className="admin-alert">{error}</div>}
      {notice && <div className="admin-notice">{notice}</div>}

      {editing && (
        <form className="admin-form-card" onSubmit={save}>
          <h2>{editing.id ? `Edit: ${editing.name}` : 'New product'}</h2>
          <div className="admin-form-grid">
            <label className="admin-field">
              <span>Name *</span>
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Category *</span>
              <select required value={editing.categoryId} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label className="admin-field">
              <span>Origin</span>
              <input value={editing.origin} onChange={(e) => setEditing({ ...editing, origin: e.target.value })} placeholder="e.g. Erode & Coimbatore, TN" />
            </label>
            <label className="admin-field">
              <span>Group (subgroup chip on the site)</span>
              <input value={editing.group} onChange={(e) => setEditing({ ...editing, group: e.target.value })} placeholder="e.g. Vegetables" />
            </label>
            <label className="admin-field admin-field-wide">
              <span>Description</span>
              <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Icon key (lucide name, optional)</span>
              <input value={editing.icon} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} placeholder="e.g. Leaf" />
            </label>
          </div>
          <div className="admin-form-actions">
            <button type="button" className="admin-btn" onClick={() => setEditing(null)}>Cancel</button>
            <button type="submit" className="admin-btn admin-btn-primary" disabled={busy}>
              {busy ? 'Saving…' : editing.id ? 'Save changes' : 'Create product'}
            </button>
          </div>
        </form>
      )}

      <div className="admin-toolbar">
        <input
          type="search"
          placeholder="Search products…"
          value={filters.q}
          onChange={(e) => setFilters({ ...filters, q: e.target.value, page: 1 })}
        />
        <select
          value={filters.categoryId}
          onChange={(e) => setFilters({ ...filters, categoryId: e.target.value, page: 1 })}
        >
          <option value="">All categories</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {!data ? (
        <div className="admin-boot">Loading…</div>
      ) : (
        <>
          <table className="admin-table">
            <thead>
              <tr><th>Name</th><th>Category</th><th>Group</th><th>Origin</th><th>Images</th><th /></tr>
            </thead>
            <tbody>
              {data.items.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong></td>
                  <td>{row.category?.name}</td>
                  <td className="admin-muted">{row.specs?.group || '—'}</td>
                  <td className="admin-muted">{row.origin || '—'}</td>
                  <td>{row.images?.length ?? 0}</td>
                  <td className="admin-row-actions">
                    <button type="button" className="admin-btn admin-btn-sm" onClick={() => setImagesFor(row)}>
                      <Icon name="Image" size={13} /> Images
                    </button>
                    <button type="button" className="admin-btn admin-btn-sm" onClick={() => openEdit(row)}>
                      <Icon name="Pencil" size={13} />
                    </button>
                    <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => remove(row)}>
                      <Icon name="Trash2" size={13} />
                    </button>
                  </td>
                </tr>
              ))}
              {data.items.length === 0 && (
                <tr><td colSpan={6} className="admin-muted">No products match.</td></tr>
              )}
            </tbody>
          </table>
          <div className="admin-pager">
            <button type="button" className="admin-btn admin-btn-sm" disabled={filters.page <= 1}
              onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>← Prev</button>
            <span>Page {data.page} / {pages} · {data.total} products</span>
            <button type="button" className="admin-btn admin-btn-sm" disabled={data.page >= pages}
              onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next →</button>
          </div>
        </>
      )}

      {imagesFor && (
        <div className="admin-img-panel">
          <div className="admin-head-row">
            <h2 className="admin-subtitle">Images — {imagesFor.name}</h2>
            <button type="button" className="admin-btn admin-btn-sm" onClick={() => setImagesFor(null)}>Close</button>
          </div>
          <div className="admin-img-grid">
            {(imagesFor.images ?? []).map((img) => (
              <figure key={img.id} className={`admin-img-card${img.isPrimary ? ' is-primary' : ''}`}>
                <img src={img.url} alt={img.alt || imagesFor.name} loading="lazy" />
                <figcaption>
                  {img.isPrimary && <span className="admin-badge">Primary</span>}
                  <span className="admin-muted">{img.alt}</span>
                  <span className="admin-img-actions">
                    {!img.isPrimary && (
                      <button type="button" className="admin-btn admin-btn-sm" onClick={() => makePrimary(img.id)}>Make primary</button>
                    )}
                    <button type="button" className="admin-btn admin-btn-sm admin-btn-danger" onClick={() => removeImage(img.id)}>Delete</button>
                  </span>
                </figcaption>
              </figure>
            ))}
            <label className="admin-img-upload">
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={uploadImage} disabled={uploading} />
              <span>
                <Icon name="UploadCloud" size={22} />
                {uploading ? 'Uploading…' : 'Upload image (jpg/png/webp, ≤8 MB)'}
              </span>
            </label>
          </div>
        </div>
      )}
    </>
  );
}
