/**
 * Phase 2 smoke test — boots the built API in-process and exercises:
 * health, login, refresh rotation, public catalog, admin guard, admin CRUD,
 * Cloudinary image upload + cascade delete. Run from apps/api after build:
 *   node ../../scripts/smoke-phase2.mjs
 */
import { config } from 'dotenv';
config();

const BASE = 'http://localhost:8080';
const results = [];
const check = (name, ok, extra = '') => {
  results.push(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` — ${extra}` : ''}`);
  return ok;
};

// 1x1 transparent PNG
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

const main = async () => {
  await import('../apps/api/dist/index.js');
  await new Promise((r) => setTimeout(r, 1500));

  const health = await fetch(`${BASE}/api/health`);
  check('health 200', health.status === 200);

  const login = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }),
  });
  const loginBody = await login.json();
  const cookie = login.headers.getSetCookie?.()?.[0] ?? login.headers.get('set-cookie');
  check('login 200 + token + cookie', login.status === 200 && !!loginBody.accessToken && !!cookie);

  const badLogin = await fetch(`${BASE}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: process.env.ADMIN_EMAIL, password: 'wrong-password' }),
  });
  check('bad login 401', badLogin.status === 401);

  const refresh = await fetch(`${BASE}/api/v1/auth/refresh`, { method: 'POST', headers: { cookie } });
  check('refresh rotates 200', refresh.status === 200 && !!refresh.headers.get('set-cookie'));

  const pubCats = await fetch(`${BASE}/api/v1/categories`);
  const pubCatsBody = await pubCats.json();
  check('public categories seeded (6)', pubCats.status === 200 && pubCatsBody.length === 6, `got ${pubCatsBody.length}`);

  const pubProducts = await fetch(`${BASE}/api/v1/products?category=spices`);
  const pubProductsBody = await pubProducts.json();
  check('public products filter', pubProducts.status === 200 && pubProductsBody.total > 0, `total ${pubProductsBody.total}`);

  const guarded = await fetch(`${BASE}/api/v1/admin/categories`);
  check('admin guard 401 without token', guarded.status === 401);

  const auth = { Authorization: `Bearer ${loginBody.accessToken}` };
  const adminCats = await fetch(`${BASE}/api/v1/admin/categories`, { headers: auth });
  check('admin categories 200 with token', adminCats.status === 200);

  const cat = await (await fetch(`${BASE}/api/v1/admin/categories`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Test Category', tagline: 'temp', description: 'temp' }),
  })).json();
  check('create category', !!cat.id, cat.slug);

  const product = await (await fetch(`${BASE}/api/v1/admin/products`, {
    method: 'POST',
    headers: { ...auth, 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Smoke Test Product', description: 'temp', categoryId: cat.id, specs: { group: 'Smoke' } }),
  })).json();
  check('create product', !!product.id, product.slug);

  const form = new FormData();
  const bytes = Buffer.from(PNG_B64, 'base64');
  form.append('file', new Blob([bytes], { type: 'image/png' }), 'smoke.png');
  form.append('alt', 'smoke image');
  const upload = await fetch(`${BASE}/api/v1/admin/products/${product.id}/images`, { method: 'POST', headers: auth, body: form });
  const uploadBody = await upload.json();
  check('cloudinary upload 201', upload.status === 201 && String(uploadBody.url).includes('res.cloudinary.com'), uploadBody.url ?? uploadBody.error);

  const delProduct = await fetch(`${BASE}/api/v1/admin/products/${product.id}`, { method: 'DELETE', headers: auth });
  check('delete product 204 (cascades image)', delProduct.status === 204);
  const delCat = await fetch(`${BASE}/api/v1/admin/categories/${cat.id}`, { method: 'DELETE', headers: auth });
  check('delete category 204', delCat.status === 204);

  const logout = await fetch(`${BASE}/api/v1/auth/logout`, { method: 'POST', headers: { cookie } });
  check('logout 200', logout.status === 200);

  console.log(results.join('\n'));
  const failed = results.filter((r) => r.startsWith('FAIL')).length;
  console.log(failed ? `SMOKE FAILED (${failed})` : 'SMOKE ALL PASS');
  process.exit(failed ? 1 : 0);
};

main().catch((error) => {
  console.error('SMOKE ERROR', error);
  process.exit(1);
});
