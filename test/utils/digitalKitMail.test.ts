import { describe, it, expect } from 'vitest'
import { buildKitGiftMail } from '~/utils/digitalKitMail'

describe('buildKitGiftMail', () => {
    it('HTML 版：附封繪與拆禮物按鈕，文字經過跳脫', () => {
        const mail = buildKitGiftMail('<b>小鋼丸</b>', '謝謝<script>', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', boxArtUrl: 'https://example.com/kits/box-art/mini.jpg' })
        expect(mail.html).toContain('<img src="https://example.com/kits/box-art/mini.jpg"')
        expect(mail.html).toContain('href="https://example.com/User/Gifts"')
        expect(mail.html).toContain('&lt;b&gt;小鋼丸&lt;/b&gt;')
        expect(mail.html).toContain('祝福：謝謝&lt;script&gt;')
        expect(mail.html).not.toContain('<script>')
        expect(buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts' }).html).not.toContain('<img')
    })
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
        expect(buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', campaignTitle: '新年買就送', count: 3 }).text).toContain('送您 3 盒數位組裝模型')
        const mail = buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', campaignTitle: '新年買就送' })
        expect(mail.text).toContain('感謝您參加「新年買就送」活動，模型店 送您一盒數位組裝模型「小鋼丸」！')
    })
    it('購買派發：主旨與內文說明是購買的套件並附訂單編號', () => {
        const mail = buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', count: 2, orderNo: '270101-ABCDEFGH' })
        expect(mail.subject).toContain('您購買的數位組裝模型已派發')
        expect(mail.text).toContain('訂單 270101-ABCDEFGH')
        expect(mail.text).toContain('2 盒')
    })
    it('模幣兌換：主旨與內文說明是兌換的套件', () => {
        const mail = buildKitGiftMail('小鋼丸', '', { giftsUrl: 'https://example.com/User/Gifts', brand: '模型店', coinRedeemed: true })
        expect(mail.subject).toContain('您兌換的數位組裝模型已派發')
        expect(mail.text).toContain('您用模幣兌換的一盒數位組裝模型「小鋼丸」已派發到您的帳號')
    })
})
