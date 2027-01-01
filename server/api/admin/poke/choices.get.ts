import { getPokeChoices } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：設定獎品時可選的數位套件（含剩下幾盒）與會員專屬優惠券
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await getPokeChoices()
})
