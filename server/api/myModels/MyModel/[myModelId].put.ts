import { prisma } from '@/server/utils/prisma'
import { parsePositiveInt } from '~/utils/parsePositiveInt'
import { parseMyModelInput } from '~/utils/modelInput'

// 修改模型基本資料：只接受白名單欄位，擁有者、關聯資料（尺寸、購買紀錄、完成資訊、收藏）不能從這裡改
export default defineEventHandler(async (event) => {
  await requireOwner(event)
  const id = parsePositiveInt(event.context.params?.myModelId)
  if (!id) throw createError({ statusCode: 404, message: '找不到這個模型' })
  const data = requireValidInput(parseMyModelInput(await readBody(event), { partial: true }))
  //品牌、比例、題材有變動時才檢查是否在選項清單內
  if (data.brand !== undefined || data.scale !== undefined || data.theme !== undefined) {
    const current = await prisma.myModel.findUnique({ where: { id }, select: { brand: true, scale: true, theme: true } })
    if (!current) throw createError({ statusCode: 404, message: '找不到這個模型' })
    await requireKnownModelOptions(data, current)
  }

  return await prisma.myModel.update({
    where: { id },
    include: {
      size: true,
      finish_infos: true,
      purchase_infos: true,
    },
    data,
  }).catch(error => rethrowNotFound(error, '找不到這個模型'))
});
