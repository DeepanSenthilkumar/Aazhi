/**
 * First-run seed: creates the admin user from .env and imports the static
 * catalog (categories + products) as starter data. Idempotent (upserts).
 * Run: npm run seed --workspace @aazhi/api
 */
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { hash } from '@node-rs/argon2';
import prisma from '../src/lib/prisma';
import { slugify } from '../src/lib/auth';
// @ts-ignore — untyped static catalog modules from the web workspace
import { CATEGORIES } from '../../web/src/data/categories.js';
// @ts-ignore — untyped static catalog modules from the web workspace
import { PRODUCTS } from '../../web/src/data/products.js';

config({ path: resolve(__dirname, '../.env') });

const main = async () => {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('ADMIN_EMAIL / ADMIN_PASSWORD missing in .env');

  const admin = await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    update: {},
    create: { email: email.toLowerCase(), name: 'Aazhi Admin', passwordHash: await hash(password), role: 'ADMIN' },
  });
  console.log(`admin ready: ${admin.email}`);

  let products = 0;
  for (const category of CATEGORIES) {
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, tagline: category.tagline, description: category.description, accent: category.accent },
      create: {
        slug: category.slug,
        name: category.name,
        tagline: category.tagline,
        description: category.description,
        accent: category.accent,
      },
    });
    const groups = PRODUCTS[category.slug] ?? [];
    for (const group of groups) {
      for (const item of group.items) {
        // eslint-disable-next-line no-await-in-loop
        await prisma.product.upsert({
          where: { slug: slugify(item.name) },
          update: { origin: item.origin, description: item.desc, specs: { group: group.group, icon: item.icon } },
          create: {
            slug: slugify(item.name),
            name: item.name,
            origin: item.origin,
            description: item.desc,
            specs: { group: group.group, icon: item.icon },
            categoryId: row.id,
          },
        });
        products += 1;
      }
    }
  }
  const counts = {
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    products: await prisma.product.count(),
  };
  console.log(`seeded ${products} product upserts; totals:`, counts);
};

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
