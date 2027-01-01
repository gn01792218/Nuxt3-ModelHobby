// 哪些頁面的畫面要用全站公開模型清單渲染，需要在 SSR 載入（寫進頁面原始碼）：首頁、作品展示頁、創作者列表與頻道頁
// 其他頁面不在 SSR 抓；要用到的元件（頁首搜尋、商品頁收藏按鈕、我的收藏）在瀏覽器端需要時才呼叫 ensureModelList
// 比對不分大小寫：路由本身不分大小寫（/gallery/1 也會進到展示頁）
export function needsModelListOnServer(path: string): boolean {
  const lower = path.split('?')[0].toLowerCase().replace(/\/+$/, '') || '/'
  return lower === '/' || lower.startsWith('/gallery/') || lower === '/creator' || lower.startsWith('/creator/')
}
