import type { FastifyInstance } from 'fastify';
import { cloudinary } from '../lib/cloudinary';
import prisma from '../lib/prisma';
import { slugify } from '../lib/auth';
import {
  categoryInputSchema, productInputSchema, imageUploadMetaSchema,
  MAX_UPLOAD_BYTES, ALLOWED_UPLOAD_MIME,
} from '@aazhi/shared';

const uniqueSlug = async (model: 'category' | 'product', base: string, ignoreId?: string) => {
  const where = (slug: string) => ({ slug, ...(ignoreId ? { NOT: { id: ignoreId } } : {}) });
  let slug = slugify(base) || 'item';
  let n = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await (model === 'category'
    ? prisma.category.findUnique({ where: where(slug) })
    : prisma.product.findUnique({ where: where(slug) }))) {
    slug = `${slugify(base)}-${n}`;
    n += 1;
  }
  return slug;
};

/** Multipart scalar field reader (fields may be single or repeated). */
const fieldValue = (fields: Record<string, unknown>, key: string): string | undefined => {
  const entry = fields[key] as { value?: string } | Array<{ value?: string }> | undefined;
  return Array.isArray(entry) ? entry[0]?.value : entry?.value;
};

/** Admin-only CRUD for categories, products and product images (Cloudinary-backed). */
export default async function adminRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);

  app.get('/categories', async () =>
    prisma.category.findMany({ orderBy: { createdAt: 'asc' }, include: { _count: { select: { products: true } } } }));

  app.post('/categories', async (request) => {
    const dto = categoryInputSchema.parse(request.body);
    return prisma.category.create({
      data: { ...dto, slug: await uniqueSlug('category', dto.slug || dto.name) },
    });
  });

  app.put('/categories/:id', async (request) => {
    const { id } = request.params as { id: string };
    const dto = categoryInputSchema.partial().parse(request.body);
    const data = { ...dto, ...(dto.slug ? { slug: await uniqueSlug('category', dto.slug, id) } : {}) };
    return prisma.category.update({ where: { id }, data });
  });

  app.delete('/categories/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    await prisma.category.delete({ where: { id } }); // cascades products + images rows
    return reply.code(204).send();
  });

  app.get('/products', async (request) => {
    const query = request.query as { categoryId?: string; q?: string; page?: string };
    const page = Math.max(1, Number(query.page ?? 1));
    const take = 24;
    const where = {
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.q ? { name: { contains: query.q, mode: 'insensitive' as const } } : {}),
    };
    const [items, total] = await prisma.$transaction([
      prisma.product.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * take,
        take,
        include: { category: true, images: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
      }),
      prisma.product.count({ where }),
    ]);
    return { items, page, take, total };
  });

  app.post('/products', async (request) => {
    const dto = productInputSchema.parse(request.body);
    return prisma.product.create({
      data: { ...dto, slug: await uniqueSlug('product', dto.name) },
      include: { category: true, images: true },
    });
  });

  app.put('/products/:id', async (request) => {
    const { id } = request.params as { id: string };
    const dto = productInputSchema.partial().parse(request.body);
    const data = { ...dto, ...(dto.name ? { slug: await uniqueSlug('product', dto.name, id) } : {}) };
    return prisma.product.update({ where: { id }, data });
  });

  app.delete('/products/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const images = await prisma.imageAsset.findMany({ where: { productId: id } });
    await prisma.product.delete({ where: { id } });
    // Best-effort remote cleanup after the DB row is gone.
    await Promise.allSettled(images.map((img) => cloudinary.uploader.destroy(img.publicId)));
    return reply.code(204).send();
  });

  app.post('/products/:id/images', async (request, reply) => {
    const { id } = request.params as { id: string };
    const file = await request.file({ limits: { fileSize: MAX_UPLOAD_BYTES, fields: 3 } });
    if (!file) return reply.code(422).send({ error: 'No file uploaded' });
    if (!ALLOWED_UPLOAD_MIME.includes(file.mimetype as (typeof ALLOWED_UPLOAD_MIME)[number])) {
      return reply.code(415).send({ error: `Allowed types: ${ALLOWED_UPLOAD_MIME.join(', ')}` });
    }
    const meta = imageUploadMetaSchema.parse({
      alt: fieldValue(file.fields, 'alt'),
      makePrimary: fieldValue(file.fields, 'makePrimary') === 'true',
    });
    const buffer = await file.toBuffer();
    const product = await prisma.product.findUnique({ where: { id }, include: { _count: { select: { images: true } } } });
    if (!product) return reply.code(404).send({ error: 'Product not found' });

    const uploaded = await new Promise<any>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { folder: `aazhi/products/${product.slug}`, resource_type: 'image' },
          (error, result) => (error ? reject(error) : resolve(result)),
        )
        .end(buffer);
    });

    const isFirst = product._count.images === 0;
    const image = await prisma.imageAsset.create({
      data: {
        productId: id,
        publicId: uploaded.public_id,
        url: uploaded.secure_url,
        alt: meta.alt ?? product.name,
        width: uploaded.width,
        height: uploaded.height,
        bytes: uploaded.bytes,
        sortOrder: product._count.images,
        isPrimary: isFirst || meta.makePrimary,
      },
    });
    if (image.isPrimary && !isFirst) {
      await prisma.imageAsset.updateMany({
        where: { productId: id, id: { not: image.id } },
        data: { isPrimary: false },
      });
    }
    return reply.code(201).send(image);
  });

  app.patch('/images/:id/primary', async (request) => {
    const { id } = request.params as { id: string };
    const image = await prisma.imageAsset.findUnique({ where: { id } });
    if (!image) return { error: 'Not found' };
    await prisma.$transaction([
      prisma.imageAsset.updateMany({ where: { productId: image.productId }, data: { isPrimary: false } }),
      prisma.imageAsset.update({ where: { id }, data: { isPrimary: true } }),
    ]);
    return prisma.imageAsset.findUnique({ where: { id } });
  });

  app.delete('/images/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const image = await prisma.imageAsset.findUnique({ where: { id } });
    if (!image) return reply.code(404).send({ error: 'Not found' });
    await prisma.imageAsset.delete({ where: { id } });
    await cloudinary.uploader.destroy(image.publicId).catch(() => undefined);
    if (image.isPrimary) {
      const next = await prisma.imageAsset.findFirst({
        where: { productId: image.productId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      if (next) await prisma.imageAsset.update({ where: { id: next.id }, data: { isPrimary: true } });
    }
    return reply.code(204).send();
  });
}
