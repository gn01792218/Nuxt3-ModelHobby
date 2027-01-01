import { getPokePageData } from '@/server/utils/pokeGame'

// 公開：洞洞樂頁的盤面（開放中的那一盤，沒有就是最近結束的一盤）；只回已戳開的洞與剩餘獎品數，功能沒開放時 board 為 null
// 每戳一洞內容就變，不快取
export default defineEventHandler(async (event) => {
    setResponseHeader(event, 'Cache-Control', 'no-store')
    return await getPokePageData()
})
