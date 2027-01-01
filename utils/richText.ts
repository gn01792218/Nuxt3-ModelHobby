// 富文本（已清洗的描述 HTML）的輕量判斷與轉換：不依賴 sanitize-html，卡片與摘要可直接用；清洗本身用 sanitizeDescriptionHtml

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
