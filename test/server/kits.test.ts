import { existsSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { listKits } from '~/server/kits'
import { computeKitGateSegment, getKitBoxArtMailUrl, getKitBoxArtUrl, kitPaintKey } from '~/utils/digitalKit'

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

    it('塗裝區：有分區的零件，每塊可上色的形狀都屬於存在的區，每區都有用到', () => {
        for (const part of kit.parts) {
            if (!part.zones?.length) {
                expect(part.pieces.every(piece => !piece.zone), `${part.id} 沒有 zones 卻指定了 zone`).toBe(true)
                continue
            }
            const zoneIds = part.zones.map(zone => zone.id)
            expect(new Set(zoneIds).size, part.id).toBe(zoneIds.length)
            for (const piece of part.pieces.filter(item => !item.fixedColor)) expect(zoneIds, part.id).toContain(piece.zone)
            for (const zoneId of zoneIds) expect(part.pieces.some(piece => piece.zone === zoneId), `${part.id}/${zoneId} 沒有形狀`).toBe(true)
        }
    })

    it('可動關節範圍合理、包含 0（初始姿勢）', () => {
        for (const part of kit.parts.filter(item => item.joint)) {
            const joint = part.joint!
            expect(joint.min, part.id).toBeLessThan(joint.max)
            expect(joint.min, part.id).toBeLessThanOrEqual(0)
            expect(joint.max, part.id).toBeGreaterThanOrEqual(0)
            expect(Math.hypot(...joint.axis), part.id).toBeGreaterThan(0)
        }
    })

    it('產品封繪：塗裝、姿勢、水貼都對得上套件，且已產生圖檔（npm run kit:box-art）', () => {
        const paintKeys = new Set(kit.parts.flatMap(part => [part.id, ...(part.zones ?? []).map(zone => kitPaintKey(part.id, zone.id))]))
        for (const [key, paint] of Object.entries(kit.boxArt.paints)) {
            expect(paintKeys.has(key), key).toBe(true)
            expect(kit.palette.some(color => color.id === paint.color), key).toBe(true)
        }
        for (const [partId, angle] of Object.entries(kit.boxArt.poses)) {
            const joint = kit.parts.find(part => part.id === partId)?.joint
            expect(joint, partId).toBeTruthy()
            expect(angle).toBeGreaterThanOrEqual(joint!.min)
            expect(angle).toBeLessThanOrEqual(joint!.max)
        }
        for (const decal of kit.boxArt.decals) {
            expect(kit.decals.some(item => item.id === decal.decalId), decal.decalId).toBe(true)
            expect(kit.parts.find(part => part.id === decal.partId)?.pieces[decal.piece], decal.partId).toBeTruthy()
        }
        expect(existsSync(`public${getKitBoxArtUrl(kit.slug)}`), '封繪圖檔').toBe(true)
        expect(existsSync(`public${getKitBoxArtMailUrl(kit.slug)}`), '通知信用的封繪圖檔').toBe(true)
    })

    it('難度是 1～5 的整數', () => {
        expect(Number.isInteger(kit.difficulty) && kit.difficulty >= 1 && kit.difficulty <= 5).toBe(true)
    })

    it('色盤與水貼設定合理', () => {
        expect(kit.palette.every(color => /^#[0-9a-f]{6}$/i.test(color.hex))).toBe(true)
        expect(kit.decalSize.min).toBeLessThan(kit.decalSize.max)
        expect(kit.decalSize.default).toBeGreaterThanOrEqual(kit.decalSize.min)
        expect(kit.decalSize.default).toBeLessThanOrEqual(kit.decalSize.max)
    })
})
