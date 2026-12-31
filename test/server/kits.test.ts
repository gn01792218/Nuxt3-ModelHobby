import { describe, it, expect } from 'vitest'
import { listKits } from '~/server/kits'
import { computeKitGateSegment } from '~/utils/digitalKit'

// 所有套件定義的基本檢查：新增或修改套件時這裡要全部通過
describe.each(listKits().map(kit => [kit.slug, kit] as const))('套件 %s', (_, kit) => {
    const partIds = kit.parts.map(part => part.id)

    it('識別碼與零件編號不重複', () => {
        expect(new Set(listKits().map(item => item.slug)).size).toBe(listKits().length)
        expect(new Set(partIds).size).toBe(partIds.length)
        expect(new Set(kit.parts.map(part => part.code)).size).toBe(kit.parts.length)
        expect(new Set(kit.palette.map(color => color.id)).size).toBe(kit.palette.length)
        expect(new Set(kit.decals.map(decal => decal.id)).size).toBe(kit.decals.length)
    })

    it('零件都在存在的板件上、至少一個湯口與一塊形狀、上一層零件存在且不循環', () => {
        for (const part of kit.parts) {
            expect(kit.runners.some(runner => runner.id === part.runner), part.id).toBe(true)
            expect(part.gates.length, part.id).toBeGreaterThan(0)
            expect(part.pieces.length, part.id).toBeGreaterThan(0)
            const seen = new Set<string>()
            let current: string | null = part.id
            while (current) {
                expect(seen.has(current), `${part.id} 的上一層循環`).toBe(false)
                seen.add(current)
                const parent: string | null = kit.parts.find(item => item.id === current)?.attach.parent ?? null
                if (parent) expect(partIds, `${current} 的上一層`).toContain(parent)
                current = parent
            }
        }
    })

    it('湯口有長度且落在板件框內', () => {
        for (const part of kit.parts) {
            const runner = kit.runners.find(item => item.id === part.runner)!
            const [halfW, halfH] = [runner.size[0] / 2, runner.size[1] / 2]
            part.gates.forEach((gate, index) => {
                const { from, to } = computeKitGateSegment(runner, part, gate)
                const label = `${part.code} 湯口 ${index}`
                expect(Math.hypot(to[0] - from[0], to[1] - from[1]), label).toBeGreaterThan(0.05)
                for (const [x, y] of [from, to]) {
                    expect(Math.abs(x), label).toBeLessThanOrEqual(halfW + 1e-9)
                    expect(Math.abs(y), label).toBeLessThanOrEqual(halfH + 1e-9)
                }
            })
        }
    })

    it('說明書步驟剛好包含每個零件一次，且上一層零件在同一步之前或同一步更前面', () => {
        const order = kit.steps.flatMap(step => step.partIds)
        expect([...order].sort()).toEqual([...partIds].sort())
        for (const part of kit.parts) {
            if (!part.attach.parent) continue
            expect(order.indexOf(part.attach.parent), `${part.id} 的上一層要先裝`).toBeLessThan(order.indexOf(part.id))
        }
    })

    it('色盤與水貼設定合理', () => {
        expect(kit.palette.every(color => /^#[0-9a-f]{6}$/i.test(color.hex))).toBe(true)
        expect(kit.decalSize.min).toBeLessThan(kit.decalSize.max)
        expect(kit.decalSize.default).toBeGreaterThanOrEqual(kit.decalSize.min)
        expect(kit.decalSize.default).toBeLessThanOrEqual(kit.decalSize.max)
    })
})
