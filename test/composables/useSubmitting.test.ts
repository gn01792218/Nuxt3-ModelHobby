import { describe, expect, it, vi } from 'vitest'
import { useSubmitting } from '../../composables/useSubmitting'

describe('useSubmitting', () => {
  it('執行期間 submitting 為 true，重複送出會被忽略，完成後解除', async () => {
    let finish!: () => void
    const handler = vi.fn(() => new Promise<void>((resolve) => { finish = resolve }))
    const { submitting, submit } = useSubmitting(handler)

    const first = submit()
    expect(submitting.value).toBe(true)
    await submit()
    expect(handler).toHaveBeenCalledTimes(1)

    finish()
    await first
    expect(submitting.value).toBe(false)
  })

  it('拋錯時也會解除，可以再次送出', async () => {
    const handler = vi.fn().mockRejectedValueOnce(new Error('失敗')).mockResolvedValueOnce(undefined)
    const { submitting, submit } = useSubmitting(handler)

    await expect(submit()).rejects.toThrow('失敗')
    expect(submitting.value).toBe(false)
    await submit()
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
