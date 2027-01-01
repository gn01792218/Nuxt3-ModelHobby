import { deleteUnusedPokePosters } from '@/server/utils/pokeGame'

// 站長：刪除剛上傳、但盤面儲存失敗或放棄編輯而沒用到的海報（任何盤面正在用的不刪）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const body = await readBody(event)
    const urls = Array.isArray(body?.urls) ? body.urls.filter((url: unknown): url is string => typeof url === 'string').slice(0, 3) : []
    await deleteUnusedPokePosters(urls)
    return { success: true }
})
