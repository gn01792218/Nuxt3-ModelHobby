// owner：後台管理用的選項清單（含各選項被幾筆模型使用）
export default defineEventHandler(async (event) => {
    await requireOwner(event)
    return await loadModelOptionAdminData()
})
