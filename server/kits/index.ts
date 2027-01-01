import type { DigitalKit } from '~/types/digitalKit'
import { toKitSummary } from '~/utils/digitalKit'
import { miniRobotKit } from './miniRobot'
import { miniTankKit } from './miniTank'
import { newYearGoat2027Kit } from './newYearGoat2027'

// 所有數位套件：新增一盒就在 server/kits/ 加一個檔案並放進這裡（步驟見 docs/digital-kit.md）
// 套件內容只放 server 端，經 API 給收禮者與站長，不打包進前端程式
const KITS: DigitalKit[] = [miniRobotKit, miniTankKit, newYearGoat2027Kit]

export function listKits(): DigitalKit[] {
    return KITS
}

export function findKit(slug: unknown): DigitalKit | null {
    return typeof slug === 'string' ? KITS.find(kit => kit.slug === slug) ?? null : null
}

export function listKitSummaries() {
    return KITS.map(toKitSummary)
}
