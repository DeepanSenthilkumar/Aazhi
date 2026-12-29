import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCategories } from '../../lib/api';
import Modal from '../ui/Modal';
import CategoryCard from './CategoryCard';
import DataError from '../ui/DataError';

/** "Start Your Order" flow — pick a category, land on its catalog. */
export default function CategorySelectModal({ open, onClose }) {
  const navigate = useNavigate();
  const [cats, setCats] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setError('');
    getCategories()
      .then((rows) => { if (alive) setCats(rows); })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [open, reloadKey]);

  const select = (slug) => {
    onClose();
    navigate(`/products/${slug}`);
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Select Product Category"
      subtitle="Choose a category to browse export-grade products and start your inquiry."
    >
      {error && <DataError message={error} onRetry={() => setReloadKey((k) => k + 1)} />}
      {!error && !cats && <p style={{ color: 'var(--muted)' }}>Loading categories…</p>}
      <div className="modal-cat-grid">
        {cats?.map((c) => (
          <CategoryCard key={c.slug} category={c} compact onSelect={select} />
        ))}
      </div>
    </Modal>
  );
}