import { listAdminPokeBoards, requirePokeBoard, updatePokeBoard } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'

// 站長：編輯盤面；準備中全部能改，開盤後只能改名稱、標題、說明、海報、每人上限
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    await updatePokeBoard(await requirePokeBoard(event), await readBody(event))
    return await listAdminPokeBoards()
})
