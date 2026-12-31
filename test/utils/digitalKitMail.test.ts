import { describe, it, expect } from 'vitest'
import { buildKitGiftMail } from '~/utils/digitalKitMail'

describe('buildKitGiftMail', () => {
    it('主旨帶套件名稱、內文帶祝福與連結', () => {
        const mail = buildKitGiftMail('小鋼丸', '謝謝支持', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店' })
        expect(mail.subject).toBe('【模型店】您收到一份數位組裝模型禮物：小鋼丸')
        expect(mail.text).toContain('祝福：謝謝支持')
        expect(mail.text).toContain('拆禮物：https://example.com/User/Gifts')
    })
    it('沒有祝福時不印祝福行；換行與控制字元不會進到主旨', () => {
        const mail = buildKitGiftMail('小鋼丸\r\nBcc: x@example.com', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店' })
        expect(mail.subject).not.toMatch(/[\r\n]/)
        expect(mail.text).not.toContain('祝福：')
    })
    it('活動送出的禮物：內文說明是哪個活動', () => {
        const mail = buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', campaignTitle: '新年買就送' })
        expect(mail.text).toContain('感謝您參加「新年買就送」活動，模型店 送您一盒數位組裝模型「小鋼丸」！')
    })
})
