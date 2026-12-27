/**
 * @aazhi/shared — single source of truth for DTO contracts.
 * The same zod schemas validate API request bodies and type the React client,
 * so a field rename breaks both sides at compile time instead of runtime.
 */
import { z } from 'zod';

/* ---------------------------------- Auth --------------------------------- */

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const tokenPairSchema = z.object({
  accessToken: z.string(),
  /** Refresh token travels only as an httpOnly cookie; echoed here for tests. */
  expiresInSeconds: z.number().int().positive(),
  user: z.object({
    id: z.string(),
    email: z.string(),
    name: z.string(),
    role: z.enum(['ADMIN', 'EDITOR']),
  }),
});
export type TokenPairDto = z.infer<typeof tokenPairSchema>;

/* -------------------------------- Catalog -------------------------------- */

export const imageAssetSchema = z.object({
  id: z.string(),
  url: z.string().url(),
  alt: z.string().max(300).default(''),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  bytes: z.number().int().nonnegative().optional(),
  isPrimary: z.boolean().default(false),
  sortOrder: z.number().int().nonnegative().default(0),
  createdAt: z.string(),
});
export type ImageAssetDto = z.infer<typeof imageAssetSchema>;

export const categorySchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(2).max(80),
  tagline: z.string().max(160).default(''),
  description: z.string().max(2000).default(''),
  accent: z.enum(['leaf', 'coral', 'amber', 'brand', 'ocean']).default('brand'),
  coverImageUrl: z.string().url().nullable().default(null),
  productCount: z.number().int().nonnegative().default(0),
});
export type CategoryDto = z.infer<typeof categorySchema>;

export const categoryInputSchema = categorySchema
  .omit({ id: true, productCount: true })
  .extend({
    /** Optional on create/update — the API derives a unique slug from slug || name. */
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
  });
export type CategoryInputDto = z.infer<typeof categoryInputSchema>;

export const productSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(2).max(120),
  origin: z.string().max(160).default(''),
  description: z.string().max(2000).default(''),
  /** Per-category flexible specs (grade, moisture, density, finish, …). */
  specs: z.record(z.string()).default({}),
  category: z.object({ id: z.string(), slug: z.string(), name: z.string() }),
  images: z.array(imageAssetSchema).default([]),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type ProductDto = z.infer<typeof productSchema>;

export const productInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  origin: z.string().trim().max(160).default(''),
  description: z.string().trim().max(2000).default(''),
  specs: z.record(z.string()).default({}),
  categoryId: z.string().min(1),
});
export type ProductInputDto = z.infer<typeof productInputSchema>;

/* ------------------------------ Image uploads ---------------------------- */

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB per image
export const ALLOWED_UPLOAD_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const imageUploadMetaSchema = z.object({
  alt: z.string().trim().max(300).default(''),
  makePrimary: z.boolean().default(false),
});
export type ImageUploadMetaDto = z.infer<typeof imageUploadMetaSchema>;

/* --------------------------------- Health -------------------------------- */

export const healthSchema = z.object({
  ok: z.literal(true),
  service: z.literal('aazhi-api'),
  timestamp: z.string(),
});
export type HealthDto = z.infer<typeof healthSchema>;