import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminCategories, adminProducts } from '../lib/adminApi';
import Icon from '../components/ui/Icon';

/** Console home — live catalog stats + latest products. */
export default function AdminDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [cats, prods] = await Promise.all([
          adminCategories.list(),
          adminProducts.list({ page: 1 }),
        ]);
        setData({ cats, recent: prods.items.slice(0, 6), totalProducts: prods.total });
      } catch (err) {
        setError(err.message);
      }
    })();
  }, []);

  if (error) return <div className="admin-alert">{error}</div>;
  if (!data) return <div className="admin-boot">Loading dashboard…</div>;

  const cards = [
    { label: 'Categories', value: data.cats.length, icon: 'FolderTree', to: '/admin/categories' },
    { label: 'Products', value: data.totalProducts, icon: 'Package', to: '/admin/products' },
    {
      label: 'Recent with images',
      value: data.recent.filter((p) => p.images?.length).length,
      icon: 'Image',
      to: '/admin/products',
    },
  ];

  return (
    <>
      <h1 className="admin-title">Dashboard</h1>
      <div className="admin-stat-grid">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className="admin-stat-card">
            <Icon name={c.icon} size={22} />
            <strong>{c.value}</strong>
            <span>{c.label}</span>
          </Link>
        ))}
      </div>

      <h2 className="admin-subtitle">Latest products</h2>
      <table className="admin-table">
        <thead>
          <tr><th>Name</th><th>Category</th><th>Origin</th><th>Images</th></tr>
        </thead>
        <tbody>
          {data.recent.map((p) => (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td>{p.category?.name}</td>
              <td className="admin-muted">{p.origin || '—'}</td>
              <td>{p.images?.length ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <Link to="/admin/products" className="admin-link">Manage all products →</Link>
    </>
  );
}
