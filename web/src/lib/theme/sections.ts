import { z } from "zod";

// ---------------------------------------------------------------------------
// Section registry: the contract between the visual editor, the storefront
// renderer, and developer theme packages. A section type declares its editable
// fields; the editor renders a form from it and the renderer consumes settings.
// ---------------------------------------------------------------------------

export type SectionField =
  | { key: string; label: string; type: "text" | "textarea" | "url" | "color"; localized?: boolean; default?: string; help?: string }
  | { key: string; label: string; type: "number"; default?: number; min?: number; max?: number }
  | { key: string; label: string; type: "boolean"; default?: boolean }
  | { key: string; label: string; type: "select"; options: { value: string; label: string }[]; default?: string }
  | { key: string; label: string; type: "collection" };

export type SectionDefinition = {
  type: string;
  name: string;
  description: string;
  category: "header" | "hero" | "content" | "commerce" | "social" | "footer";
  fields: SectionField[];
};

export const SECTIONS: SectionDefinition[] = [
  {
    type: "announcement-bar",
    name: "公告栏",
    description: "顶部细条公告，适合促销与运费提示。",
    category: "header",
    fields: [
      { key: "text", label: "公告文字", type: "text", localized: true, default: "Free shipping over $50" },
      { key: "link", label: "链接", type: "url", default: "" },
      { key: "background", label: "背景色", type: "color", default: "#111111" },
      { key: "foreground", label: "文字色", type: "color", default: "#ffffff" },
    ],
  },
  {
    type: "header",
    name: "页头",
    description: "店铺名、导航与购物车入口。",
    category: "header",
    fields: [
      { key: "showLogo", label: "显示 Logo", type: "boolean", default: true },
      { key: "menuLabel1", label: "导航 1", type: "text", localized: true, default: "Shop" },
      { key: "menuLink1", label: "导航 1 链接", type: "url", default: "/collections/all" },
      { key: "menuLabel2", label: "导航 2", type: "text", localized: true, default: "About" },
      { key: "menuLink2", label: "导航 2 链接", type: "url", default: "/pages/about" },
      { key: "sticky", label: "吸顶", type: "boolean", default: true },
    ],
  },
  {
    type: "hero",
    name: "主视觉",
    description: "大图 + 标题 + 按钮的首屏区块。",
    category: "hero",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "New season, new arrivals" },
      { key: "subheading", label: "副标题", type: "textarea", localized: true, default: "Thoughtfully made essentials, shipped worldwide." },
      { key: "image", label: "背景图 URL", type: "url", default: "" },
      { key: "ctaLabel", label: "按钮文字", type: "text", localized: true, default: "Shop now" },
      { key: "ctaLink", label: "按钮链接", type: "url", default: "/collections/all" },
      { key: "height", label: "高度", type: "select", options: [{ value: "sm", label: "小" }, { value: "md", label: "中" }, { value: "lg", label: "大" }], default: "md" },
      { key: "align", label: "对齐", type: "select", options: [{ value: "left", label: "左" }, { value: "center", label: "居中" }], default: "center" },
      { key: "layout", label: "布局", type: "select", options: [{ value: "center", label: "居中大图" }, { value: "split", label: "左右分屏" }, { value: "editorial", label: "编辑排版（浅底左对齐）" }], default: "center" },
    ],
  },
  {
    type: "product-grid",
    name: "商品网格",
    description: "展示商品集合。",
    category: "commerce",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "Featured products" },
      { key: "collection", label: "集合", type: "collection" },
      { key: "limit", label: "数量", type: "number", default: 8, min: 1, max: 24 },
      { key: "columns", label: "列数", type: "select", options: [{ value: "2", label: "2" }, { value: "3", label: "3" }, { value: "4", label: "4" }], default: "3" },
      { key: "cardStyle", label: "卡片样式", type: "select", options: [{ value: "rounded", label: "圆角" }, { value: "sharp", label: "直角描边" }, { value: "soft", label: "柔和大圆角" }], default: "rounded" },
    ],
  },
  {
    type: "featured-product",
    name: "精选商品",
    description: "单个商品的图文介绍。",
    category: "commerce",
    fields: [
      { key: "productSlug", label: "商品 Slug", type: "text", default: "" },
      { key: "heading", label: "标题", type: "text", localized: true, default: "" },
    ],
  },
  {
    type: "rich-text",
    name: "富文本",
    description: "自由排版的一段文字。",
    category: "content",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "" },
      { key: "content", label: "正文（支持 Markdown 换行）", type: "textarea", localized: true, default: "Tell your brand story here." },
      { key: "align", label: "对齐", type: "select", options: [{ value: "left", label: "左" }, { value: "center", label: "居中" }], default: "center" },
    ],
  },
  {
    type: "image-with-text",
    name: "图文分栏",
    description: "一侧图片、一侧文字。",
    category: "content",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "Crafted with care" },
      { key: "body", label: "正文", type: "textarea", localized: true, default: "Every piece is made in small batches." },
      { key: "image", label: "图片 URL", type: "url", default: "" },
      { key: "imagePosition", label: "图片位置", type: "select", options: [{ value: "left", label: "左" }, { value: "right", label: "右" }], default: "left" },
      { key: "ctaLabel", label: "按钮文字", type: "text", localized: true, default: "" },
      { key: "ctaLink", label: "按钮链接", type: "url", default: "" },
    ],
  },
  {
    type: "testimonial-carousel",
    name: "评价轮播",
    description: "商家编辑的推荐语轮播。",
    category: "social",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "What customers say" },
      { key: "quote1", label: "推荐语 1", type: "textarea", localized: true, default: "Quality is outstanding." },
      { key: "author1", label: "署名 1", type: "text", default: "Mia K." },
      { key: "quote2", label: "推荐语 2", type: "textarea", localized: true, default: "Shipped fast, packed beautifully." },
      { key: "author2", label: "署名 2", type: "text", default: "Jon P." },
      { key: "quote3", label: "推荐语 3", type: "textarea", localized: true, default: "My new favorite store." },
      { key: "author3", label: "署名 3", type: "text", default: "Ana S." },
    ],
  },
  {
    type: "newsletter",
    name: "邮件订阅",
    description: "收集邮箱的表单区块。",
    category: "social",
    fields: [
      { key: "heading", label: "标题", type: "text", localized: true, default: "Join the list" },
      { key: "body", label: "说明", type: "textarea", localized: true, default: "Early access to new drops and offers." },
      { key: "buttonLabel", label: "按钮", type: "text", localized: true, default: "Subscribe" },
      { key: "align", label: "对齐", type: "select", options: [{ value: "center", label: "居中" }, { value: "left", label: "左对齐" }], default: "center" },
    ],
  },
  {
    type: "footer",
    name: "页脚",
    description: "底部信息与链接。",
    category: "footer",
    fields: [
      { key: "text", label: "版权文字", type: "text", localized: true, default: "© {year} {store}. All rights reserved." },
      { key: "showPrivacy", label: "显示隐私政策链接", type: "boolean", default: true },
      { key: "paymentIcons", label: "显示支付图标", type: "boolean", default: true },
    ],
  },
];

export const SECTION_MAP = new Map(SECTIONS.map((s) => [s.type, s]));

export function sectionDefaults(type: string): Record<string, unknown> {
  const def = SECTION_MAP.get(type);
  if (!def) return {};
  const out: Record<string, unknown> = {};
  for (const field of def.fields) out[field.key] = "default" in field ? field.default : undefined;
  return out;
}

export type ThemeSection = { id: string; type: string; settings: Record<string, unknown> };

export const themeJsonSchema = z.object({
  name: z.string().min(1),
  version: z.string().default("1.0.0"),
  developer: z.string().optional(),
  colorScheme: z.record(z.string(), z.string()).default({}),
  presets: z
    .object({
      home: z.array(z.object({ type: z.string(), settings: z.record(z.string(), z.unknown()).default({}) })).default([]),
      product: z.array(z.object({ type: z.string(), settings: z.record(z.string(), z.unknown()).default({}) })).default([]),
    })
    .default({ home: [], product: [] }),
});

export type ThemeJson = z.infer<typeof themeJsonSchema>;
