import { describe, it, expect } from 'vitest'
import { replaceItemById, upsertItemsById } from '@/utils/replaceItemById'

describe('replaceItemById', () => {
  it('should replace the item with the same id', () => {
    const list = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }]
    replaceItemById(list, { id: 2, name: 'B' })
    expect(list).toEqual([{ id: 1, name: 'a' }, { id: 2, name: 'B' }])
  })

  it('should replace the first item (index 0)', () => {
    const list = [{ id: 1, name: 'a' }]
    replaceItemById(list, { id: 1, name: 'A' })
    expect(list).toEqual([{ id: 1, name: 'A' }])
  })

  it('should do nothing when id is not found or list is undefined', () => {
    const list = [{ id: 1, name: 'a' }]
    replaceItemById(list, { id: 3, name: 'c' })
    expect(list).toEqual([{ id: 1, name: 'a' }])
    expect(() => replaceItemById(undefined, { id: 1, name: 'a' })).not.toThrow()
  })
})

describe('upsertItemsById', () => {
  it('同 id 的整筆替換，找不到的加到最後', () => {
    const list = [{ id: 1, name: 'a' }, { id: 2, name: 'b' }]
    upsertItemsById(list, [{ id: 2, name: 'B' }, { id: 3, name: 'c' }])
    expect(list).toEqual([{ id: 1, name: 'a' }, { id: 2, name: 'B' }, { id: 3, name: 'c' }])
  })

  it('list 為 undefined 時不動作', () => {
    expect(() => upsertItemsById(undefined, [{ id: 1, name: 'a' }])).not.toThrow()
  })
})
