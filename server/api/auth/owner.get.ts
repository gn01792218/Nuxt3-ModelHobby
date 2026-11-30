// 目前登入者是否為站長：前端顯示 owner 限定功能用，只回布林值，不外流站長 email
export default defineEventHandler(async (event) => {
    return { isOwner: await isOwnerRequest(event) }
})
