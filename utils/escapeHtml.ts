// 把文字放進 HTML（例如 HTML 通知信）前跳脫特殊字元，內容一律當純文字顯示
const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }

export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, char => HTML_ESCAPES[char]!)
}
