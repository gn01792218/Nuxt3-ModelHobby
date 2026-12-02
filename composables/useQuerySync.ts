import type { Router } from "vue-router"
import { isSameQuery, mergeQuery, type QueryUpdates, type RawQueryValue } from "~/utils/queryState"

//同一頁可能有好幾組 useQuerySync（例如篩選＋排序），router.replace 是非同步的，各自用目前網址計算會互相蓋掉；
//所以同一個 router 的更新集中處理：同一輪的更新先合併再一次送出，上一次更新還在進行中時以它的目標網址為基準
//以 router 實體為 key，SSR 時每個請求各有自己的 router，不會互相影響
const queryUpdateQueues = new WeakMap<Router, { updates: QueryUpdates | null, inflight: Record<string, RawQueryValue> | null }>()

function scheduleQueryUpdate(router: Router, path: string, updates: QueryUpdates) {
  let queue = queryUpdateQueues.get(router)
  if (!queue) queryUpdateQueues.set(router, queue = { updates: null, inflight: null })
  if (queue.updates) {
    Object.assign(queue.updates, updates)
    return
  }
  queue.updates = { ...updates }
  const target = queue
  Promise.resolve().then(() => {
    const merged = target.updates ?? {}
    target.updates = null
    const current = router.currentRoute.value
    if (current.path !== path) return
    const base = target.inflight ?? current.query
    const next = mergeQuery(base, merged)
    if (isSameQuery(base, next)) return
    target.inflight = next
    router.replace({ query: next as Record<string, string>, hash: current.hash })
      .finally(() => { if (target.inflight === next) target.inflight = null })
  })
}

export interface QuerySyncField<T> {
  state: Ref<T>
  defaultValue: T
  //網址 → 狀態：值不合法時回傳 undefined（改用預設值）
  fromQuery: (raw: RawQueryValue) => T | undefined
  //狀態 → 網址：回傳 undefined 或空字串代表不放進網址
  toQuery: (value: T) => string | undefined
}

// 讓篩選、排序、分頁等狀態跟網址 query 同步：開頁時（含 SSR）從網址還原，狀態改變時用 router.replace 更新網址（不新增瀏覽紀錄），
// 回上一頁或分享連結時就能還原同樣的條件；預設值不寫進網址，保持網址乾淨
export default function useQuerySync(fields: Record<string, QuerySyncField<any>>) {
  const route = useRoute()
  const router = useRouter()
  //這組狀態所屬的頁面路徑：換到別頁的過程中不去改網址、也不讀別頁的 query
  const path = route.path
  const entries = Object.entries(fields)

  function applyQuery(query: Record<string, RawQueryValue>) {
    for (const [key, field] of entries) {
      const value = field.fromQuery(query[key]) ?? field.defaultValue
      if (field.state.value !== value) field.state.value = value
    }
  }

  function buildUpdates(): QueryUpdates {
    return Object.fromEntries(entries.map(([key, field]) =>
      [key, field.state.value === field.defaultValue ? undefined : field.toQuery(field.state.value)]
    ))
  }

  applyQuery(route.query)

  //網址被外部改變時（例如使用者在網址列修改、同頁的其他連結）同步回狀態
  watch(() => route.query, (query) => {
    if (route.path === path) applyQuery(query)
  })

  //狀態改變時更新網址；同一輪同時改多個狀態（例如清除篩選）只會觸發一次
  watch(() => entries.map(([, field]) => field.state.value), () => {
    if (router.currentRoute.value.path === path) scheduleQueryUpdate(router, path, buildUpdates())
  })
}
