import { describe, it, expect } from 'vitest'
import { escapeHtml } from '~/utils/escapeHtml'

describe('escapeHtml', () => {
    it('跳脫 HTML 特殊字元，其他文字不變', () => {
        expect(escapeHtml('<img src="x" onerror=\'a\'>&中文')).toBe('&lt;img src=&quot;x&quot; onerror=&#39;a&#39;&gt;&amp;中文')
        expect(escapeHtml('小鋼丸')).toBe('小鋼丸')
    })
})
