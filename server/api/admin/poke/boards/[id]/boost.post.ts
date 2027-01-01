import { boostPokeBoard, listAdminPokeBoards, requirePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：開盤後加碼（新獎項隨機放進還沒戳開的銘謝惠顧洞）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await boostPokeBoard(await requirePokeBoard(event), await readBody(event))
    return await listAdminPokeBoards()
})
