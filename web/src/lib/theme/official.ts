// Official themes shipped with noobshop. Each theme is a preset of sections
// for the home and product pages plus a color scheme. The themes deliberately
// differ in layout (hero style, card style, composition), not just colors:
// Aurora = centered photo hero + rounded cards, Mono = editorial typography
// + sharp cards, Bloom = split hero + soft oversized cards.
// Merchants can switch themes from the admin; developers can push their own
// via the theme CLI.

export type OfficialTheme = {
  key: string;
  name: string;
  description: string;
  style: string;
  colorScheme: Record<string, string>;
  home: { type: string; settings: Record<string, unknown> }[];
  product: { type: string; settings: Record<string, unknown> }[];
};

const TOTE_IMAGE = "https://images.unsplash.com/photo-1594223274512-ad4803739b7c?w=1200&q=80";
const MUG_IMAGE = "https://images.unsplash.com/photo-1514228742587-6b1558fca3d?w=1200&q=80";

export const OFFICIAL_THEMES: OfficialTheme[] = [
  {
    key: "aurora",
    name: "Aurora",
    description: "干净明亮的编辑风格，适合生活方式与家居品牌。",
    style: "居中大图 Hero · 圆角卡片 · 青绿色点缀",
    colorScheme: { background: "#ffffff", foreground: "#171717", accent: "#0f766e", muted: "#f5f5f5" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "Free shipping over $50", zh: "满 $50 免运费" }, background: "#111111", foreground: "#ffffff" } },
      {
        type: "hero",
        settings: {
          heading: { en: "Thoughtfully made essentials", zh: "精心制作的日常好物" },
          subheading: { en: "Shipped worldwide from our studio.", zh: "从我们的工作室发往全球。" },
          ctaLabel: { en: "Shop now", zh: "立即选购" },
          ctaLink: "/collections/all",
          height: "md",
          align: "center",
          layout: "center",
          image: TOTE_IMAGE,
        },
      },
      { type: "product-grid", settings: { heading: { en: "Featured products", zh: "精选商品" }, limit: 8, columns: "3", cardStyle: "rounded" } },
      { type: "image-with-text", settings: { heading: { en: "Crafted with care", zh: "用心制作" }, body: { en: "Every piece is made in small batches.", zh: "每一件都小批量制作。" }, image: MUG_IMAGE, imagePosition: "left" } },
      { type: "testimonial-carousel", settings: { heading: { en: "What customers say", zh: "客户评价" }, quote1: { en: "Quality is outstanding.", zh: "质量非常好。" }, author1: "Mia K.", quote2: { en: "Shipped fast, packed beautifully.", zh: "发货快，包装精美。" }, author2: "Jon P." } },
      { type: "newsletter", settings: { heading: { en: "Join the list", zh: "订阅邮件" }, body: { en: "Early access to new drops.", zh: "抢先获取新品。" }, buttonLabel: { en: "Subscribe", zh: "订阅" }, align: "center" } },
    ],
    product: [
      { type: "rich-text", settings: { heading: { en: "You may also like", zh: "你可能也喜欢" }, content: { en: "Browse the full collection for more.", zh: "浏览全部商品。" }, align: "center" } },
    ],
  },
  {
    key: "mono",
    name: "Mono",
    description: "极简黑白编辑排版，大标题、锐利直角和大量留白，适合设计感强的服饰与配饰。",
    style: "编辑式大标题 · 直角描边卡片 · 纯黑白",
    colorScheme: { background: "#fafafa", foreground: "#0a0a0a", accent: "#0a0a0a", muted: "#eeeeee" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "New drop: winter edits", zh: "新品：冬季系列" }, background: "#0a0a0a", foreground: "#ffffff" } },
      {
        type: "hero",
        settings: {
          heading: { en: "Less, but better", zh: "少即是多" },
          subheading: { en: "Considered objects for everyday use. Nothing decorative, nothing missing.", zh: "为日常而设计。不多余，也不缺失。" },
          ctaLabel: { en: "Explore the collection", zh: "探索系列" },
          ctaLink: "/collections/all",
          height: "lg",
          align: "left",
          layout: "editorial",
        },
      },
      { type: "product-grid", settings: { heading: { en: "The collection", zh: "系列" }, limit: 8, columns: "4", cardStyle: "sharp" } },
      { type: "rich-text", settings: { heading: { en: "Our philosophy", zh: "我们的理念" }, content: { en: "We make fewer things, better. Each piece is designed once and made to last.", zh: "我们做得更少，但更好。每件产品都只设计一次，经久耐用。" }, align: "left" } },
      { type: "newsletter", settings: { heading: { en: "Stay in touch", zh: "保持联系" }, body: { en: "One email a month, no noise.", zh: "每月一封，不打扰。" }, buttonLabel: { en: "Join", zh: "加入" }, align: "left" } },
    ],
    product: [
      { type: "rich-text", settings: { heading: { en: "Details", zh: "详情" }, content: { en: "Designed in our studio. Materials and care instructions ship with every order.", zh: "在工作室设计。材质与护理说明随单附送。" }, align: "left" } },
    ],
  },
  {
    key: "bloom",
    name: "Bloom",
    description: "暖橙色调与柔和的大圆角卡片，像一家温暖的手作小店，适合美妆、手作与礼品。",
    style: "左右分屏 Hero · 大圆角软卡片 · 暖橙色",
    colorScheme: { background: "#fffaf5", foreground: "#3b2f2a", accent: "#c2410c", muted: "#fde8d7" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "Handmade in small batches", zh: "小批量手工制作" }, background: "#c2410c", foreground: "#ffffff" } },
      {
        type: "hero",
        settings: {
          heading: { en: "Made with warmth", zh: "带着温度的手作" },
          subheading: { en: "Small-batch goods for your home, made one at a time.", zh: "为你的家制作的小批量好物，一件一件慢慢来。" },
          ctaLabel: { en: "Shop the collection", zh: "选购系列" },
          ctaLink: "/collections/all",
          layout: "split",
          image: TOTE_IMAGE,
        },
      },
      { type: "product-grid", settings: { heading: { en: "Best sellers", zh: "畅销商品" }, limit: 6, columns: "3", cardStyle: "soft" } },
      { type: "testimonial-carousel", settings: { heading: { en: "Loved by customers", zh: "客户喜爱" }, quote1: { en: "Beautiful packaging and fast delivery.", zh: "包装很美，发货也快。" }, author1: "Lena M.", quote2: { en: "It feels handmade in the best way.", zh: "那种手作感特别打动人。" }, author2: "Ana R." } },
      { type: "image-with-text", settings: { heading: { en: "Our studio", zh: "我们的工作室" }, body: { en: "Made by hand, one at a time, in our little studio.", zh: "在我们的小工作室里，一件一件手工制作。" }, image: MUG_IMAGE, imagePosition: "right" } },
      { type: "newsletter", settings: { heading: { en: "Get 10% off", zh: "领取 9 折优惠" }, body: { en: "Subscribe for a welcome discount.", zh: "订阅即享欢迎折扣。" }, buttonLabel: { en: "Subscribe", zh: "订阅" }, align: "center" } },
    ],
    product: [
      { type: "testimonial-carousel", settings: { heading: { en: "Customer love", zh: "客户好评" }, quote1: { en: "Exactly as pictured!", zh: "和图片一模一样！" }, author1: "Sara T." } },
    ],
  },
];

export const THEME_KEYS = OFFICIAL_THEMES.map((t) => t.key);
