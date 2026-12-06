import { afterEach, describe, expect, it } from 'vitest'
import { isInteractiveClick } from '@/utils/isInteractiveClick'

function clickOn(target: Element): MouseEvent {
  const event = new MouseEvent('click', { bubbles: true })
  Object.defineProperty(event, 'target', { value: target })
  return event
}

describe('isInteractiveClick', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    window.getSelection()?.removeAllRanges()
  })

  it('點卡片的一般文字不算', () => {
    document.body.innerHTML = '<div class="card"><p id="text">商品名稱</p></div>'
    expect(isInteractiveClick(clickOn(document.getElementById('text')!))).toBe(false)
  })

  it('點按鈕、連結、勾選框（含其內部元素）算', () => {
    document.body.innerHTML = `
      <div class="card">
        <button><span id="in-button">編輯</span></button>
        <a href="/shop/1" id="link">查看</a>
        <input type="checkbox" id="checkbox">
      </div>`
    expect(isInteractiveClick(clickOn(document.getElementById('in-button')!))).toBe(true)
    expect(isInteractiveClick(clickOn(document.getElementById('link')!))).toBe(true)
    expect(isInteractiveClick(clickOn(document.getElementById('checkbox')!))).toBe(true)
  })

  it('有選取文字時算（拖曳選字不切換）', () => {
    document.body.innerHTML = '<div class="card"><p id="text">商品名稱</p></div>'
    const text = document.getElementById('text')!
    const range = document.createRange()
    range.selectNodeContents(text)
    window.getSelection()!.addRange(range)
    expect(isInteractiveClick(clickOn(text))).toBe(true)
  })
})
