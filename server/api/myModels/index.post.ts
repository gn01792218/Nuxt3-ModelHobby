import { serverSupabaseUser } from '#supabase/server'
import { prisma } from '@/server/utils/prisma'
import { parseMyModelInput, parsePurchaseInfoInput } from '~/utils/modelInput'
import { toPurchaseInfoCreateData } from '@/server/utils/purchaseInfoExtraCost'

// 狀態記在購買資訊上，模型與第一筆購買資訊必須一起建立；購買資訊寫入失敗時模型也不會被建立
// 欄位一律經白名單轉換，模型擁有者取登入者（不信任前端傳的 userId）
export default defineEventHandler(async (event)=>{
    await requireOwner(event)
    const user = await serverSupabaseUser(event)
    const { purchase_info, ...modelBody } = (await readBody(event)) ?? {}
    if (!purchase_info) throw createError({ statusCode: 400, message: '請填寫購買資訊' })
    const model = requireValidInput(parseMyModelInput(modelBody))
    const purchaseInfo = requireValidInput(parsePurchaseInfoInput(purchase_info))
    //品牌、比例、題材的檢查與建立在同一個交易裡（取選項共用鎖），檢查後不會有選項被改名或刪除
    return await prisma.$transaction(async (tx) => {
        await lockModelOptions(tx, 'shared')
        await requireKnownModelOptions(tx, model)
        return await tx.myModel.create({
            data:{
                ...model,
                userId: user?.id ?? null,
                purchase_infos: { create: toPurchaseInfoCreateData(purchaseInfo) },
            }
        })
    }, MODEL_OPTION_TX_OPTIONS).catch(rethrowTransactionBusy)
})
