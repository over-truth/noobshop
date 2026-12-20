import { z } from "zod";

export const emailSchema = z.string().trim().toLowerCase().email("邮箱格式不正确");
export const passwordSchema = z.string().min(8, "密码至少 8 位").max(200);

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().trim().max(120).optional(),
  storeName: z.string().trim().min(1, "请填写店铺名称").max(120),
});

export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1) });

export const storeSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(2000).optional().nullable(),
  contactEmail: z.string().email().optional().nullable().or(z.literal("")),
  baseCurrency: z.string().length(3).default("USD"),
  locale: z.string().max(10).default("en"),
  country: z.string().length(2).default("US"),
});

export const stripeKeysSchema = z.object({
  secretKey: z.string().trim().startsWith("sk_", "Stripe 密钥应以 sk_ 开头"),
  publishableKey: z.string().trim().startsWith("pk_", "Stripe 公钥应以 pk_ 开头"),
  webhookSecret: z.string().trim().optional().or(z.literal("")),
});

export const localizedText = z.record(z.string(), z.string());

export const variantInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().max(200).default("Default"),
  sku: z.string().trim().max(100).optional().nullable(),
  optionValues: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
  priceCents: z.coerce.number().int().min(0),
  compareAtCents: z.coerce.number().int().min(0).optional().nullable(),
  weightGrams: z.coerce.number().int().min(0).default(0),
  inventoryQty: z.coerce.number().int().default(0),
  trackInventory: z.boolean().default(true),
});

export const productInput = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, "Slug 只能包含小写字母、数字和连字符").max(160),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  title: localizedText,
  description: localizedText.default({}),
  seoTitle: localizedText.default({}),
  seoDescription: localizedText.default({}),
  options: z.array(z.object({ name: z.string(), values: z.array(z.string()) })).default([]),
  media: z.array(z.object({ url: z.string(), alt: z.string().optional().default("") })).default([]),
  variants: z.array(variantInput).min(1),
});

export const discountInput = z.object({
  code: z.string().trim().min(2).max(60).regex(/^[A-Za-z0-9_-]+$/),
  kind: z.enum(["percentage", "fixed"]),
  value: z.coerce.number().int().min(1),
  minSubtotalCents: z.coerce.number().int().min(0).default(0),
  usageLimit: z.coerce.number().int().min(1).optional().nullable(),
  endsAt: z.string().datetime().optional().nullable(),
  active: z.boolean().default(true),
});

export const shippingRateInput = z.object({
  name: z.string().trim().min(1).max(120),
  countryCodes: z.array(z.string()).min(1).default(["*"]),
  priceCents: z.coerce.number().int().min(0),
  minWeightGrams: z.coerce.number().int().min(0).default(0),
  maxWeightGrams: z.coerce.number().int().min(0).optional().nullable(),
  minSubtotalCents: z.coerce.number().int().min(0).default(0),
  maxSubtotalCents: z.coerce.number().int().min(0).optional().nullable(),
});

export const pageInput = z.object({
  kind: z.enum(["home", "product", "collection", "page", "cart", "checkout", "thanks", "404"]),
  handle: z.string().max(120).optional().nullable(),
  title: localizedText.default({}),
  sections: z.array(z.object({ id: z.string(), type: z.string(), settings: z.record(z.string(), z.unknown()).default({}) })),
  published: z.boolean().default(true),
});

export const popupInput = z.object({
  title: localizedText,
  body: localizedText.default({}),
  ctaText: localizedText.default({}),
  collectEmail: z.boolean().default(true),
  delaySeconds: z.coerce.number().int().min(0).max(600).default(5),
  active: z.boolean().default(false),
});

export const checkoutContactSchema = z.object({
  email: z.string().email("请输入有效邮箱"),
  shippingAddress: z.object({
    firstName: z.string().min(1, "请填写名字"),
    lastName: z.string().min(1, "请填写姓氏"),
    address1: z.string().min(1, "请填写地址"),
    address2: z.string().optional().default(""),
    city: z.string().min(1, "请填写城市"),
    province: z.string().optional().default(""),
    postalCode: z.string().optional().default(""),
    country: z.string().length(2, "请选择国家/地区"),
    phone: z.string().optional().default(""),
  }),
  shippingRateId: z.string().uuid().optional().nullable(),
});

export const apiKeyInput = z.object({ name: z.string().trim().min(1).max(120) });

export const webhookInput = z.object({
  url: z.string().url(),
  topics: z.array(z.string()).default(["order.created"]),
});

export type ProductInput = z.infer<typeof productInput>;
export type VariantInput = z.infer<typeof variantInput>;
