/**
 * Public catalog API client.
 * Fetches from the Fastify backend and transforms rows into the exact shapes
 * the UI components consume. Errors are NOT swallowed and there is NO static
 * fallback: when the backend is unreachable the pages must show the failure,
 * so problems surface immediately instead of misleading visitors with stale
 * built-in data. (Static data files remain only as the backend seed source
 * and for frontend design assets like category photos.)
 */
import { CATEGORIES } from '../data/categories';

// Production: web + api are same-origin, so an empty base means relative
// fetches ("/api/v1/..."). Dev: hit the local Fastify server. Override anytime
// with VITE_API_URL.
export const API_BASE =
  import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '' : 'http://localhost:8080');

async function getJSON(path) {
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`);
  } catch {
    throw new Error(`Cannot reach the catalog service at ${API_BASE}. Is the backend running?`);
  }
  if (!res.ok) {
    throw new Error(`Catalog service error (${res.status}) on ${path}`);
  }
  return res.json();
}

/**
 * Categories from the DB, merged with the static visual registry
 * (photo / label / icon are frontend design assets; text + counts come from the DB).
 */
export async function getCategories() {
  const rows = await getJSON('/api/v1/categories');
  return rows.map((c) => {
    const visual = CATEGORIES.find((s) => s.slug === c.slug) ?? {};
    return {
      ...visual,
      ...c,
      image: c.coverImageUrl || visual.image || '/images/warehouse.png',
      productCount: c._count?.products ?? 0,
    };
  });
}

/**
 * All products of one category (follows pagination), grouped by specs.group
 * into `{ group, items: [{ name, origin, desc, icon, image }] }` — the shape
 * CategoryPage + ProductCard render.
 */
export async function getCategoryProducts(slug) {
  let items = [];
  let total = Infinity;
  let page = 1;
  while (items.length < total) {
    // eslint-disable-next-line no-await-in-loop
    const data = await getJSON(`/api/v1/products?category=${encodeURIComponent(slug)}&page=${page}`);
    items = items.concat(data.items);
    total = data.total;
    if (data.items.length === 0) break;
    page += 1;
  }
  const groups = [];
  for (const p of items) {
    const groupName = p.specs?.group || 'Products';
    let bucket = groups.find((g) => g.group === groupName);
    if (!bucket) {
      bucket = { group: groupName, items: [] };
      groups.push(bucket);
    }
    const primary = p.images?.find((i) => i.isPrimary) ?? p.images?.[0];
    bucket.items.push({
      name: p.name,
      origin: p.origin,
      desc: p.description,
      icon: p.specs?.icon,
      image: primary?.url ?? null,
    });
  }
  return { groups, total: items.length };
}
