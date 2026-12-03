// 導覽列目前所在項目：從候選路徑中找出符合目前網址的「最長」那個
// 子頁面（例如 /shop/12）也算符合上層路徑（/shop）；多個符合時取最長的，避免 /User/MyModel/Shop 同時點亮 /User/MyModel
// 首頁 '/' 只在完全相同時符合；比對不分大小寫（vue-router 預設路由不分大小寫）
export function findActiveNavPath(paths: string[], currentPath: string): string | null {
  const normalize = (path: string) => (path.length > 1 ? path.replace(/\/+$/, '') : path).toLowerCase()
  const current = normalize(currentPath)
  let active: string | null = null
  for (const path of paths) {
    if (!path) continue
    const target = normalize(path)
    const matched = target === '/' ? current === '/' : current === target || current.startsWith(`${target}/`)
    if (matched && (!active || target.length > normalize(active).length)) active = path
  }
  return active
}
