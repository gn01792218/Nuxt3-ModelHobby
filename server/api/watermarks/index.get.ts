import { toWatermark } from '~/utils/watermark'

// owner 讀取所有浮水印
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return (await listWatermarks()).map(toWatermark)
})
