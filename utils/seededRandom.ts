// 可重現的亂數（mulberry32）：同一個 seed 產生同一串數字，讓 SSR 與瀏覽器隨機結果一致
function createSeededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// 依 seed 洗牌後取前 count 筆，不改動原陣列
export function seededPick<T>(items: T[], count: number, seed: number): T[] {
  const random = createSeededRandom(seed)
  const shuffled = [...items]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled.slice(0, count)
}

// 產生隨機種子（0 ~ 2^32-1）：SSR 頁面用 useState 包起來，伺服器產生後隨頁面傳到瀏覽器
export function createRandomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32)
}
