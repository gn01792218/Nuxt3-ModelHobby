import { createPokeBoard, listAdminPokeBoards } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'
import { parsePokeBoardInput } from '~/utils/pokeGame'

// 站長：新增盤面（準備中，還沒排洞）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await createPokeBoard(requireValidInput(parsePokeBoardInput(await readBody(event))))
    return await listAdminPokeBoards()
})
