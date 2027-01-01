// 同一個請求內只算一次：結果（含 Promise）存在 event.context，同時或之後的呼叫共用同一份；失敗要自己在 load 裡轉成值，避免把 rejected Promise 存下來
export function memoizeInContext<T>(context: Record<string, unknown>, key: string, load: () => Promise<T>): Promise<T> {
    if (!(key in context)) context[key] = load()
    return context[key] as Promise<T>
}
