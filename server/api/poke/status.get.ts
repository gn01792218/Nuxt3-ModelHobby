import { getPokeNavStatus } from '@/server/utils/pokeGame'
import { withPublicCdnCache } from '@/server/utils/cdnCache'

// 公開：主選單的洞洞樂紅點（開放中的盤快戳完了）；所有訪客相同，走公開快取與 CDN 快取，每戳一洞清除（tag 同 POKE_BOARD_CACHE_KEY）
export default defineEventHandler(async (event) => {
    return withPublicCdnCache(event, await getPokeNavStatus())
})
