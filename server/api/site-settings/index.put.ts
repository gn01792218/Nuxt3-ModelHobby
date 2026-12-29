import { saveSiteSettings } from '@/server/utils/siteSetting'
import { parseSiteSettingsInput } from '~/utils/siteSetting'

// owner 修改網站設定（全站一筆）：成功後清掉網站設定的公開快取，並刪除換掉的舊圖
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    const input = requireValidInput(parseSiteSettingsInput(await readBody(event)))
    return await saveSiteSettings(input)
})
