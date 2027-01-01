import { savePokeSettings } from '@/server/utils/pokeGame'
import { setNoStore } from '@/server/utils/order'
import { parsePokeSettingsInput } from '~/utils/pokeGame'

// 站長：洞洞樂開放與否、每滿幾元送 1 次；存在網站設定那一筆，回傳整份網站設定（成功後清掉網站設定的公開快取，見 utils/publicCachePolicy.ts）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    setNoStore(event)
    return await savePokeSettings(requireValidInput(parsePokeSettingsInput(await readBody(event))))
})
