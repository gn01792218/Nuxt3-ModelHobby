import { deletePokeBoard, listAdminPokeBoards, requirePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：刪除還沒有人戳過的盤面（連同海報圖）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await deletePokeBoard(await requirePokeBoard(event))
    return await listAdminPokeBoards()
})
