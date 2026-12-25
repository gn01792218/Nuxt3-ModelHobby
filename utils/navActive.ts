// 導覽列目前所在項目：網址跟項目路徑完全相同才算，子頁面（例如 /shop/12）不會點亮上層項目（/shop）
// 比對不分大小寫（vue-router 預設路由不分大小寫）、忽略結尾斜線
export function findActiveNavPath(paths: string[], currentPath: string): string | null {
  const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path).toLowerCase()
  const current = normalize(currentPath)
  return paths.find(path => path && normalize(path) === current) ?? null
}
