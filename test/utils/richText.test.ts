import { describe, it, expect } from 'vitest'
import { isBlankRichText, richTextToPlainText } from '@/utils/richText'

describe('isBlankRichText', () => {
  it('should treat empty or tag-only html as blank', () => {
    expect(isBlankRichText(null)).toBe(true)
    expect(isBlankRichText('')).toBe(true)
    expect(isBlankRichText('<p></p>')).toBe(true)
    expect(isBlankRichText('<p>&nbsp; </p><p><br></p>')).toBe(true)
  })

  it('should not treat text or images as blank', () => {
    expect(isBlankRichText('<p>盒況良好</p>')).toBe(false)
    expect(isBlankRichText('<p><img src="https://a/b.webp"></p>')).toBe(false)
  })
})

describe('richTextToPlainText', () => {
  it('段落與換行補空白、解開 HTML 字元、縮減空白', () => {
    expect(richTextToPlainText('<p>A&amp;B</p><p>C<br>D</p>')).toBe('A&B C D')
    expect(richTextToPlainText('<ul><li>一</li><li>二</li></ul>')).toBe('一 二')
    expect(richTextToPlainText('&amp;lt;')).toBe('&lt;')
    expect(richTextToPlainText(null)).toBe('')
  })
})
