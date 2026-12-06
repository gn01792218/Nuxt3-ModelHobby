import { buildRobotsTxt } from '~/utils/seo'

// robots.txt：會員/後台/登入頁面禁止收錄，並指向 sitemap
export default defineEventHandler((event) => {
    setHeader(event, 'Content-Type', 'text/plain; charset=utf-8')
    return buildRobotsTxt(useRuntimeConfig(event).public.siteUrl)
})
