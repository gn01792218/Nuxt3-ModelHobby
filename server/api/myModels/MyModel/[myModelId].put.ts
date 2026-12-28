import { prisma } from '@/server/utils/prisma'
import { purchaseInfoExtraCostsInclude } from '@/server/utils/purchaseInfoExtraCost'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parseMyModelInput } from '~/utils/modelInput'

// 修改模型基本資料：只接受白名單欄位，擁有者、關聯資料（尺寸、購買紀錄、完成資訊、收藏）不能從這裡改
export default defineEventHandler(async (event) => {
  await requireOwner(event)
  const id = parsePositiveInt(event.context.params?.myModelId)
  if (!id) throw createError({ statusCode: 404, message: '找不到這個模型' })
  const data = requireValidInput(parseMyModelInput(await readBody(event), { partial: true }))
  const include = { size: true, finish_infos: true, purchase_infos: { include: purchaseInfoExtraCostsInclude } } as const

  //品牌、比例、題材沒有變動時直接更新
  if (data.brand === undefined && data.scale === undefined && data.theme === undefined) {
    return await prisma.myModel.update({ where: { id }, include, data })
      .catch(error => rethrowNotFound(error, '找不到這個模型'))
  }
  //有變動時，檢查是否在選項清單內與更新在同一個交易裡（取選項共用鎖），檢查後不會有選項被改名或刪除
  return await prisma.$transaction(async (tx) => {
    await lockModelOptions(tx, 'shared')
    const current = await tx.myModel.findUnique({ where: { id }, select: { brand: true, scale: true, theme: true } })
    if (!current) throw createError({ statusCode: 404, message: '找不到這個模型' })
    await requireKnownModelOptions(tx, data, current)
    return await tx.myModel.update({ where: { id }, include, data })
  }, MODEL_OPTION_TX_OPTIONS).catch(rethrowTransactionBusy)
});
