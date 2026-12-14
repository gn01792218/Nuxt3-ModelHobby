import { describe, it, expect } from 'vitest'
import { getModelAdminPath } from '@/utils/modelRoute'
import { isOwnerOnlyPath } from '@/utils/restrictedRoutes'

describe('getModelAdminPath', () => {
  it('產生後台模型頁路徑，且屬於限站長頁面', () => {
    expect(getModelAdminPath(12)).toBe('/User/MyModel/ModelDetail-12')
    expect(isOwnerOnlyPath(getModelAdminPath(12))).toBe(true)
  })
})
