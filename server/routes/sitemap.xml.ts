import { getCachedPublicModelList } from '@/server/utils/myModel'
import { getCachedPublicListings } from '@/server/utils/publicListings'
import { getPublicCreators } from '@/server/utils/creator'
import { SITEMAP_STATIC_PATHS, buildSitemapXml } from '~/utils/seo'
import { hasFinishedGallery } from '~/utils/modelShowcase'
import type { Model } from '~/types/model'

// sitemap.xml：固定公開頁面＋有完成照的展示頁＋上架中的商品頁＋作者頻道頁；資料都來自已過濾的公開清單（走公開快取）
export default defineEventHandler(async (event) => {
    const [models, listings, creators] = await Promise.all([getCachedPublicModelList(), getCachedPublicListings(), getPublicCreators()])
    const paths = [
        ...SITEMAP_STATIC_PATHS,
        ...(models as unknown as Model[]).filter(hasFinishedGallery).map(model => `/Gallery/${model.id}`),
        ...listings.map(listing => `/shop/${listing.id}`),
        ...creators.map(creator => `/creator/${creator.slug}`),
    ]
    setHeader(event, 'Content-Type', 'application/xml; charset=utf-8')
    return buildSitemapXml(useRuntimeConfig(event).public.siteUrl, paths)
})
