import { describe, it, expect } from 'vitest'
import { replaceItemById } from '@/utils/replaceItemById'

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
