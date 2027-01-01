// 登入者 email 是否為站長：站長 email 只能來自 server 端 runtimeConfig，任一邊沒值都不算站長
export function matchesOwnerEmail(email: string | null | undefined, ownerEmail: string | null | undefined): boolean {
    return !!ownerEmail && !!email && email === ownerEmail
}
