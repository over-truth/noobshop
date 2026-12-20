// Official themes shipped with noobshop. Each theme is a preset of sections
// for the home and product pages plus a color scheme. Merchants can switch
// themes from the admin; developers can push their own via the theme CLI.

export type OfficialTheme = {
  key: string;
  name: string;
  description: string;
  colorScheme: Record<string, string>;
  home: { type: string; settings: Record<string, unknown> }[];
  product: { type: string; settings: Record<string, unknown> }[];
};

export const OFFICIAL_THEMES: OfficialTheme[] = [
  {
    key: "aurora",
    name: "Aurora",
    description: "干净明亮的编辑风格，适合生活方式与家居品牌。",
    colorScheme: { background: "#ffffff", foreground: "#171717", accent: "#0f766e", muted: "#f5f5f5" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "Free shipping over $50", zh: "满 $50 免运费" }, background: "#111111", foreground: "#ffffff" } },
      { type: "hero", settings: { heading: { en: "Thoughtfully made essentials", zh: "精心制作的日常好物" }, subheading: { en: "Shipped worldwide from our studio.", zh: "从我们的工作室发往全球。" }, ctaLabel: { en: "Shop now", zh: "立即选购" }, ctaLink: "/collections/all", height: "md", align: "center" } },
      { type: "product-grid", settings: { heading: { en: "Featured products", zh: "精选商品" }, limit: 8, columns: "3" } },
      { type: "image-with-text", settings: { heading: { en: "Crafted with care", zh: "用心制作" }, body: { en: "Every piece is made in small batches.", zh: "每一件都小批量制作。" }, imagePosition: "left" } },
      { type: "testimonial-carousel", settings: { heading: { en: "What customers say", zh: "客户评价" }, quote1: { en: "Quality is outstanding.", zh: "质量非常好。" }, author1: "Mia K.", quote2: { en: "Shipped fast, packed beautifully.", zh: "发货快，包装精美。" }, author2: "Jon P." } },
      { type: "newsletter", settings: { heading: { en: "Join the list", zh: "订阅邮件" }, body: { en: "Early access to new drops.", zh: "抢先获取新品。" }, buttonLabel: { en: "Subscribe", zh: "订阅" } } },
    ],
    product: [
      { type: "rich-text", settings: { heading: { en: "You may also like", zh: "你可能也喜欢" }, content: { en: "Browse the full collection for more.", zh: "浏览全部商品。" }, align: "center" } },
    ],
  },
  {
    key: "mono",
    name: "Mono",
    description: "极简黑白排版，适合设计感强的服饰与配饰。",
    colorScheme: { background: "#fafafa", foreground: "#0a0a0a", accent: "#0a0a0a", muted: "#eeeeee" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "New drop: winter edits", zh: "新品：冬季系列" }, background: "#0a0a0a", foreground: "#ffffff" } },
      { type: "hero", settings: { heading: { en: "Less, but better", zh: "少即是多" }, subheading: { en: "Considered objects for everyday use.", zh: "为日常而设计。" }, ctaLabel: { en: "Explore", zh: "探索" }, ctaLink: "/collections/all", height: "lg", align: "left" } },
      { type: "product-grid", settings: { heading: { en: "The collection", zh: "系列" }, limit: 8, columns: "4" } },
      { type: "rich-text", settings: { heading: { en: "Our philosophy", zh: "我们的理念" }, content: { en: "We make fewer things, better.", zh: "我们做得更少，但更好。" }, align: "center" } },
      { type: "newsletter", settings: { heading: { en: "Stay in touch", zh: "保持联系" }, body: { en: "One email a month, no noise.", zh: "每月一封，不打扰。" }, buttonLabel: { en: "Join", zh: "加入" } } },
    ],
    product: [],
  },
  {
    key: "bloom",
    name: "Bloom",
    description: "柔和暖色与圆角卡片，适合美妆、手作与礼品。",
    colorScheme: { background: "#fffaf5", foreground: "#3b2f2a", accent: "#c2410c", muted: "#fde8d7" },
    home: [
      { type: "announcement-bar", settings: { text: { en: "Handmade in small batches", zh: "小批量手工制作" }, background: "#c2410c", foreground: "#ffffff" } },
      { type: "hero", settings: { heading: { en: "Made with warmth", zh: "带着温度的手作" }, subheading: { en: "Small-batch goods for your home.", zh: "为你的家制作的小批量好物。" }, ctaLabel: { en: "Shop the collection", zh: "选购系列" }, ctaLink: "/collections/all", height: "md", align: "center" } },
      { type: "product-grid", settings: { heading: { en: "Best sellers", zh: "畅销商品" }, limit: 6, columns: "3" } },
      { type: "testimonial-carousel", settings: { heading: { en: "Loved by customers", zh: "客户喜爱" }, quote1: { en: "Beautiful packaging and fast delivery.", zh: "包装很美，发货也快。" }, author1: "Lena M." } },
      { type: "image-with-text", settings: { heading: { en: "Our studio", zh: "我们的工作室" }, body: { en: "Made by hand, one at a time.", zh: "一件一件手工制作。" }, imagePosition: "right" } },
      { type: "newsletter", settings: { heading: { en: "Get 10% off", zh: "领取 9 折优惠" }, body: { en: "Subscribe for a welcome discount.", zh: "订阅即享欢迎折扣。" }, buttonLabel: { en: "Subscribe", zh: "订阅" } } },
    ],
    product: [
      { type: "testimonial-carousel", settings: { heading: { en: "Customer love", zh: "客户好评" }, quote1: { en: "Exactly as pictured!", zh: "和图片一模一样！" }, author1: "Sara T." } },
    ],
  },
];

export const THEME_KEYS = OFFICIAL_THEMES.map((t) => t.key);
