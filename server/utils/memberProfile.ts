import { prisma } from '@/server/utils/prisma'

// 會員自己的暱稱與簡介（userId 由呼叫端從 token 取得）：回傳查詢本身，讓呼叫端可以跟其他讀取併進同一個 $transaction，再用 utils/member.ts 的 toMyProfile 轉成回應
export function myProfileQuery(userId: string) {
    return prisma.profile.findUnique({ where: { userId }, select: { name: true, bio: true } })
}
