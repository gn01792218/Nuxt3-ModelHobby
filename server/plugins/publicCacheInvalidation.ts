// 會影響公開資料的寫入 API 成功後，在回應送出前清掉公開快取（含同名 tag 的 Netlify CDN 快取），前台下一次請求就會拿到新資料
// 要在回應前 await 完成：serverless 函式送出回應後可能立刻被凍結，放到回應後做會清不掉
export default defineNitroPlugin((nitroApp) => {
    nitroApp.hooks.hook('beforeResponse', async (event) => {
        //加了 CDN 快取標頭的公開回應不准帶 Set-Cookie，避免把 cookie 一起快取給其他訪客（server/utils/cdnCache.ts）
        if (event.context.publicCdnCache) event.node.res.removeHeader('set-cookie')
        const target = getPublicCacheClearTarget(event)
        if (!target) return
        if (event.node.res.statusCode >= 400) return
        if (target === 'all') await clearPublicCache()
        else await clearPublicCacheKeys(target)
    })
})
