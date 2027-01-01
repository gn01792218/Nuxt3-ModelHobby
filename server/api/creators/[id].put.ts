import { saveCreator } from '@/server/utils/creator'
import { parseCreatorInput } from '~/utils/creatorInput'
import { parsePositiveInt } from '~/utils/parsePositiveInt'

// owner 修改作者頻道：成功後清掉公開快取（頻道名稱會出現在所有作品卡片上），並刪除換掉的舊圖
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const id = parsePositiveInt(event.context.params?.id)
    if (!id) throw createError({ statusCode: 404, message: '找不到這個頻道' })
    const input = requireValidInput(parseCreatorInput(await readBody(event)))
    return await saveCreator(id, input)
})
