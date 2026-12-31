import { describe, it, expect } from 'vitest'
import { wrapBoxArtText } from '~/utils/kitBoxArt'

// 每個字寬 1，方便算
const measure = (value: string) => value.length

describe('wrapBoxArtText', () => {
    it('放得下就不換行', () => {
        expect(wrapBoxArtText('小鋼丸 MK-1', 20, measure)).toEqual(['小鋼丸 MK-1'])
    })
    it('優先在空白處斷行', () => {
        expect(wrapBoxArtText('Q 版機器人 小鋼丸 MK-1', 7, measure)).toEqual(['Q 版機器人', '小鋼丸', 'MK-1'])
    })
    it('單一段太長時逐字斷', () => {
        expect(wrapBoxArtText('超級無敵長的名稱', 3, measure)).toEqual(['超級無', '敵長的', '名稱'])
    })
})
