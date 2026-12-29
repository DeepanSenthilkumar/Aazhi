import { Link, NavLink, Outlet } from 'react-router-dom';
import Logo from '../components/ui/Logo';
import Icon from '../components/ui/Icon';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: 'LayoutDashboard', end: true },
  { to: '/admin/categories', label: 'Categories', icon: 'FolderTree' },
  { to: '/admin/products', label: 'Products', icon: 'Package' },
];

/** Console chrome: sidebar + topbar; page content renders through <Outlet/>. */
export default function AdminLayout({ user, onLogout }) {
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <Link to="/admin" className="admin-brand">
          <Logo size={34} />
          <span>Aazhi <strong>Admin</strong></span>
        </Link>
        <nav className="admin-nav">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            >
              <Icon name={item.icon} size={17} /> {item.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="admin-nav-link admin-nav-foot">
          <Icon name="ExternalLink" size={16} /> View public site
        </Link>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <span className="admin-user">
            <Icon name="UserCircle" size={18} /> {user.email}
          </span>
          <button type="button" className="admin-btn" onClick={onLogout}>
            <Icon name="LogOut" size={15} /> Log out
          </button>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
