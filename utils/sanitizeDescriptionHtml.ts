import sanitizeHtml from "sanitize-html"

// 富文本"描述"欄位允許的標籤/屬性，跟 RichTextEditor 工具列功能對齊(粗體/斜體/底線/刪除線、清單、標題、連結、圖片、字體顏色)
const ALLOWED_TAGS = [
  "p", "br", "strong", "em", "u", "s",
  "ul", "ol", "li",
  "h1", "h2", "h3",
  "a", "img", "span"
]

const ALLOWED_ATTRIBUTES: sanitizeHtml.IOptions["allowedAttributes"] = {
  a: ["href", "target", "rel"],
  img: ["src", "alt"],
  span: ["class"]
}

// 字體顏色只允許站上既有色階，跟 RichTextEditor.vue 的 FONT_COLORS 對齊
const ALLOWED_CLASSES: sanitizeHtml.IOptions["allowedClasses"] = {
  span: ["text-main-700", "text-acent-600", "text-earth-700", "text-olive-700", "text-steel-700"]
}

export function sanitizeDescriptionHtml(html: string | null | undefined): string {
  if (!html) return ""
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: ALLOWED_ATTRIBUTES,
    allowedClasses: ALLOWED_CLASSES,
    allowedSchemes: ["https"],
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer nofollow", target: "_blank" })
    }
  })
}

// 富文本轉成純文字（摘要、搜尋描述用）：段落與清單項目之間補空白、解開常見的 HTML 字元，連續空白縮成一個
export function richTextToPlainText(html: string | null | undefined): string {
  if (!html) return ""
  return html
    .replace(/<\/(p|h[1-3]|li)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
}

// 富文本是否沒有任何文字內容（例如編輯器清空後留下的 <p></p>）；有圖片不算空白
export function isBlankRichText(html: string | null | undefined): boolean {
  if (!html) return true
  if (/<img\b/i.test(html)) return false
  return !html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim()
}
