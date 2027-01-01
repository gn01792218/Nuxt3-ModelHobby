import { listPokeWins, requirePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：這一盤的中獎名單（含會員 Email、暱稱、發獎狀態）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await listPokeWins(await requirePokeBoard(event))
})
