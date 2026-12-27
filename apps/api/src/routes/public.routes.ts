import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import prisma from '../lib/prisma';

const CACHE_HEADERS = {
  'cache-control': 'public, s-maxage=300, stale-while-revalidate=600',
};

const productSelect: Prisma.ProductSelect = {
  id: true,
  slug: true,
  name: true,
  origin: true,
  description: true,
  specs: true,
  isActive: true,
  category: { select: { slug: true, name: true, accent: true } },
  images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
};

/** Read-only catalog for the public site (CDN-cacheable). */
export default async function publicRoutes(app: FastifyInstance) {
  app.get('/categories', async (_request, reply) => {
    reply.headers(CACHE_HEADERS);
    return prisma.category.findMany({
      where: { products: { some: { isActive: true } } },
      orderBy: { createdAt: 'asc' },
      include: { _count: { select: { products: true } } },
    });
  });

  app.get('/products', async (request, reply) => {
    reply.headers(CACHE_HEADERS);
    const query = request.query as { category?: string; q?: string; page?: string };
    const page = Math.max(1, Number(query.page ?? 1));
    const take = 24;
    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({
        where: {
          isActive: true,
          ...(query.category ? { category: { slug: query.category } } : {}),
          ...(query.q
            ? { OR: [{ name: { contains: query.q, mode: 'insensitive' } }, { origin: { contains: query.q, mode: 'insensitive' } }] }
            : {}),
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * take,
        take,
        select: productSelect,
      }),
      prisma.product.count({
        where: {
          isActive: true,
          ...(query.category ? { category: { slug: query.category } } : {}),
        },
      }),
    ]);
    return { items, page, take, total };
  });

  app.get('/products/:slug', async (request, reply) => {
    const { slug } = request.params as { slug: string };
    const product = await prisma.product.findUnique({
      where: { slug },
      select: productSelect,
    });
    if (!product || !product.isActive) return reply.code(404).send({ error: 'Not found' });
    reply.headers(CACHE_HEADERS);
    return product;
  });
}
