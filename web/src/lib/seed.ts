import { withStore } from "./tenant";
import * as schema from "./db/schema";

// Provisions a fresh store: official theme, starter pages, shipping, tax and
// display currencies. Used by registration and the demo seed.
export async function seedNewStore(storeId: string): Promise<void> {
  await withStore(storeId, async (tx) => {
    const [theme] = await tx
      .insert(schema.themes)
      .values({
        storeId,
        name: "Aurora",
        developer: "noobshop",
        status: "installed",
        colorScheme: { background: "#ffffff", foreground: "#171717", accent: "#0f766e", muted: "#f5f5f5" },
      })
      .returning();
    const homeSections = [
      { id: "announce", type: "announcement-bar", settings: { text: { en: "Free shipping over $50", zh: "满 $50 免运费" }, link: "", background: "#111111", foreground: "#ffffff" } },
      { id: "hero", type: "hero", settings: { heading: { en: "New season, new arrivals", zh: "新季新品" }, subheading: { en: "Thoughtfully made essentials, shipped worldwide.", zh: "精心制作，全球发货。" }, image: "", ctaLabel: { en: "Shop now", zh: "立即选购" }, ctaLink: "/collections/all", height: "md", align: "center" } },
      { id: "grid", type: "product-grid", settings: { heading: { en: "Featured products", zh: "精选商品" }, collection: "", limit: 8, columns: "3" } },
      { id: "story", type: "image-with-text", settings: { heading: { en: "Crafted with care", zh: "用心制作" }, body: { en: "Every piece is made in small batches.", zh: "每一件都小批量制作。" }, image: "", imagePosition: "left", ctaLabel: { en: "", zh: "" }, ctaLink: "" } },
      { id: "quotes", type: "testimonial-carousel", settings: { heading: { en: "What customers say", zh: "客户评价" }, quote1: { en: "Quality is outstanding.", zh: "质量非常好。" }, author1: "Mia K.", quote2: { en: "Shipped fast, packed beautifully.", zh: "发货快，包装精美。" }, author2: "Jon P.", quote3: { en: "My new favorite store.", zh: "我最喜欢的新店。" }, author3: "Ana S." } },
      { id: "news", type: "newsletter", settings: { heading: { en: "Join the list", zh: "订阅邮件" }, body: { en: "Early access to new drops and offers.", zh: "抢先获取新品与优惠。" }, buttonLabel: { en: "Subscribe", zh: "订阅" } } },
      { id: "foot", type: "footer", settings: { text: { en: "© {year} {store}. All rights reserved.", zh: "© {year} {store} 保留所有权利。" }, showPrivacy: true, paymentIcons: true } },
    ];
    await tx.insert(schema.pages).values([
      { storeId, themeId: theme.id, kind: "home", handle: null, title: { en: "Home", zh: "首页" }, sections: homeSections },
      { storeId, themeId: theme.id, kind: "page", handle: "about", title: { en: "About", zh: "关于我们" }, sections: [{ id: "about-rt", type: "rich-text", settings: { heading: { en: "About us", zh: "关于我们" }, content: { en: "Edit this page in the theme editor.", zh: "可在主题编辑器中修改此页面。" }, align: "center" } }] },
      { storeId, themeId: theme.id, kind: "page", handle: "privacy", title: { en: "Privacy policy", zh: "隐私政策" }, sections: [{ id: "privacy-rt", type: "rich-text", settings: { heading: { en: "Privacy policy", zh: "隐私政策" }, content: { en: "We process orders and payments to fulfill your purchase. Payment data is handled by Stripe. Contact the store for data requests.", zh: "我们处理订单与支付以完成您的购买。支付数据由 Stripe 处理。如需行使数据权利，请联系店铺。" }, align: "left" } }] },
      { storeId, themeId: theme.id, kind: "page", handle: "terms", title: { en: "Terms of service", zh: "服务条款" }, sections: [{ id: "terms-rt", type: "rich-text", settings: { heading: { en: "Terms of service", zh: "服务条款" }, content: { en: "Edit these terms for your store.", zh: "请按你的店铺情况修改这些条款。" }, align: "left" } }] },
    ]);
    const [profile] = await tx.insert(schema.shippingProfiles).values({ storeId, name: "Standard", isDefault: true }).returning();
    await tx.insert(schema.shippingRates).values([
      { storeId, profileId: profile.id, name: "US Standard (3-5 days)", countryCodes: ["US"], priceCents: 500, minWeightGrams: 0 },
      { storeId, profileId: profile.id, name: "International (7-14 days)", countryCodes: ["*"], priceCents: 1200, minWeightGrams: 0 },
      { storeId, profileId: profile.id, name: "Free US Shipping over $50", countryCodes: ["US"], priceCents: 0, minSubtotalCents: 5000 },
    ]);
    await tx.insert(schema.taxSettings).values({ storeId }).onConflictDoNothing();
    await tx.insert(schema.currencyRates).values([
      { storeId, currency: "EUR", rate: "0.92" },
      { storeId, currency: "GBP", rate: "0.79" },
      { storeId, currency: "CNY", rate: "7.25" },
      { storeId, currency: "JPY", rate: "156.00" },
    ]);
  });
}
