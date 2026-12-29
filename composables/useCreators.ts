import type { Model } from '~/types/model'
import type { ModelFinishInfo } from '~/types/finishInfo'
import {
  getDefaultCreator,
  getModelAuthors,
  getModelCoverAuthor,
  resolveFinishInfoAuthor,
  type CreatorSummary,
} from '~/utils/creator'
import useApiBase from './api/useApiBase'

const CREATORS_KEY = 'creators'

// 作者頻道清單與「作品的作者是誰」：全站共用同一個 key（每張作品卡片都會呼叫，共用進行中的請求並沿用已取得的資料），
// 抓不到時當作沒有頻道（不顯示作者），不跳錯誤通知；判斷規則在 utils/creator.ts
export default () => {
  const { useFetchApi } = useApiBase()
  const { data, status } = useFetchApi<CreatorSummary[]>('/api/creators', 'get', undefined, {
    key: CREATORS_KEY,
    dedupe: 'defer',
    silentError: true,
    getCachedData: (key: string, nuxtApp: any) => nuxtApp.payload.data[key] ?? nuxtApp.static.data[key],
  })
  const creators = computed<CreatorSummary[]>(() => data.value ?? [])
  const defaultCreator = computed(() => getDefaultCreator(creators.value))
  const creatorsLoaded = computed(() => status.value === 'success' || status.value === 'error')

  // 資料庫存的是 R2 上傳端點的網址（瀏覽器讀不到），顯示時一律轉成公開網址；空值回空字串
  const { getModelMainImagePublicUrl } = useMyModelImg()
  function creatorImageSrc(url: string): string {
    return url ? getModelMainImagePublicUrl(url) : ''
  }

  function finishInfoAuthor(info: Pick<ModelFinishInfo, 'creatorId' | 'authorName'> | null | undefined) {
    return resolveFinishInfoAuthor(info, creators.value)
  }
  function modelCoverAuthor(model: Pick<Model, 'finish_infos'>) {
    return getModelCoverAuthor(model, creators.value)
  }
  function modelAuthors(model: Pick<Model, 'finish_infos'>) {
    return getModelAuthors(model, creators.value)
  }

  // 後台儲存成功後換掉清單裡的那一筆，全站立即套用
  function updateCreator(creator: CreatorSummary) {
    data.value = creators.value.map(item => item.id === creator.id
      ? { id: creator.id, slug: creator.slug, name: creator.name, avatarUrl: creator.avatarUrl, bannerUrl: creator.bannerUrl }
      : item)
  }

  return { creators, defaultCreator, creatorsLoaded, creatorImageSrc, finishInfoAuthor, modelCoverAuthor, modelAuthors, updateCreator }
}
