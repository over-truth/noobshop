import path from "node:path";
import { getClient, getDb, migrate, migratePostgres, usingPostgres } from "../src/lib/db/client";

// Seeds a demo store with products, a theme, pages and shipping so the
// storefront and admin have meaningful data out of the box.
// Uses DATABASE_URL (served Postgres) when set, otherwise the embedded DB.
const root = path.resolve(import.meta.dirname, "..");
process.chdir(root);

if (usingPostgres()) {
  await migratePostgres();
} else {
  const client = await getClient();
  await migrate(client);
}
const db = await getDb();
const schema = await import("../src/lib/db/schema");
const { eq } = await import("drizzle-orm");
const { hashPassword } = await import("../src/lib/crypto");
const { seedNewStore } = await import("../src/lib/seed");
const { withStore } = await import("../src/lib/tenant");

const existing = await db.select().from(schema.stores).where(eq(schema.stores.slug, "demo"));
if (existing.length > 0) {
  console.log("Demo store already exists, skipping.");
  process.exit(0);
}

const [user] = await db
  .insert(schema.users)
  .values({ email: "demo@noobshop.dev", passwordHash: hashPassword("demo12345"), name: "Demo Merchant" })
  .returning();
const [store] = await db
  .insert(schema.stores)
  .values({
    name: "Aurora Studio",
    slug: "demo",
    description: "Handmade essentials shipped worldwide.",
    contactEmail: "demo@noobshop.dev",
    baseCurrency: "USD",
    locale: "en",
    country: "US",
    trialEndsAt: new Date(Date.now() + 14 * 24 * 3600 * 1000),
  })
  .returning();
await withStore(store.id, (tx) => tx.insert(schema.memberships).values({ storeId: store.id, userId: user.id, role: "owner" }));
await seedNewStore(store.id);

const productSeed = [
  {
    slug: "linen-tote",
    title: { en: "Linen Tote", zh: "亚麻托特包" },
    description: { en: "A roomy everyday tote woven from European linen.", zh: "欧洲亚麻编织的日常大容量托特包。" },
    media: [{ url: "https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=800&q=80", alt: "Linen tote" }],
    options: [{ name: "Color", values: ["Natural", "Black"] }],
    variants: [
      { title: "Natural", optionValues: [{ name: "Color", value: "Natural" }], priceCents: 3800, inventoryQty: 25, weightGrams: 300 },
      { title: "Black", optionValues: [{ name: "Color", value: "Black" }], priceCents: 3800, inventoryQty: 12, weightGrams: 300 },
    ],
  },
  {
    slug: "ceramic-mug",
    title: { en: "Ceramic Mug", zh: "陶瓷马克杯" },
    description: { en: "Stoneware mug glazed by hand. Dishwasher safe.", zh: "手工上釉的炻器马克杯，可用洗碗机。" },
    media: [{ url: "https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?w=800&q=80", alt: "Ceramic mug" }],
    options: [],
    variants: [{ title: "Default", optionValues: [], priceCents: 2200, inventoryQty: 40, weightGrams: 450 }],
  },
  {
    slug: "cotton-tee",
    title: { en: "Organic Cotton Tee", zh: "有机棉 T 恤" },
    description: { en: "Heavyweight organic cotton, garment dyed.", zh: "重磅有机棉，成衣染色。" },
    media: [{ url: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80", alt: "Cotton tee" }],
    options: [{ name: "Size", values: ["S", "M", "L"] }],
    variants: [
      { title: "S", optionValues: [{ name: "Size", value: "S" }], priceCents: 3200, inventoryQty: 10, weightGrams: 200 },
      { title: "M", optionValues: [{ name: "Size", value: "M" }], priceCents: 3200, inventoryQty: 18, weightGrams: 210 },
      { title: "L", optionValues: [{ name: "Size", value: "L" }], priceCents: 3200, inventoryQty: 0, weightGrams: 220 },
    ],
  },
  {
    slug: "beeswax-candle",
    title: { en: "Beeswax Candle", zh: "蜂蜡香薰蜡烛" },
    description: { en: "Pure beeswax, 40 hour burn time.", zh: "纯蜂蜡，可燃烧 40 小时。" },
    media: [{ url: "https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?w=800&q=80", alt: "Candle" }],
    options: [],
    variants: [{ title: "Default", optionValues: [], priceCents: 1800, inventoryQty: 60, weightGrams: 350 }],
  },
];

await withStore(store.id, async (tx) => {
  for (const p of productSeed) {
    const [product] = await tx
      .insert(schema.products)
      .values({ storeId: store.id, slug: p.slug, status: "active", title: p.title, description: p.description, options: p.options, media: p.media })
      .returning();
    await tx.insert(schema.productVariants).values(
      p.variants.map((v, i) => ({
        storeId: store.id,
        productId: product.id,
        title: v.title,
        optionValues: v.optionValues,
        priceCents: v.priceCents,
        inventoryQty: v.inventoryQty,
        weightGrams: v.weightGrams,
        position: i,
      })),
    );
  }
});

console.log(JSON.stringify({ ok: true, store: store.slug, user: user.email, password: "demo12345" }));
process.exit(0);
