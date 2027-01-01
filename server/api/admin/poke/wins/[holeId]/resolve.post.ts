import { listPokeWins, resolvePokeWin } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'
import { prisma } from '@/server/utils/prisma'

// 站長：標記實體獎品已寄出、或自動發獎失敗的已另外處理，回傳這一盤最新的中獎名單
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    const boardId = await resolvePokeWin(event)
    return await listPokeWins(await prisma.pokeBoard.findUniqueOrThrow({ where: { id: boardId } }))
})
