<template>
    <main class="space-y-6">
        <SectionTitle title="網站設定" icon="i-heroicons-cog-6-tooth" />
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PanelCard>
                <div class="mb-3 flex items-center gap-2">
                    <h3 class="font-bold text-steel-50">網站名稱與 Logo</h3>
                    <UButton class="ml-auto" icon="i-heroicons-pencil-square" label="編輯" size="sm" color="primary" variant="outline" @click="brandOpen = true" />
                </div>
                <div class="mb-3 rounded-lg bg-main px-4 py-3 text-main-50">
                    <SiteBrand :title="siteSettings.headerTitle" :accent="siteSettings.headerTitleAccent" :subtitle="siteSettings.headerSubtitle" :logo-src="siteImages.logo" />
                </div>
                <dl class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InfoItem label="網站名稱（分頁標題）" :value="siteSettings.siteName" />
                    <InfoItem label="簡稱（通知信）" :value="siteSettings.shortName" />
                    <InfoItem label="Logo" :value="siteSettings.logoUrl ? '已上傳' : '預設圖示'" />
                </dl>
            </PanelCard>

            <PanelCard>
                <div class="mb-3 flex items-center gap-2">
                    <h3 class="font-bold text-steel-50">搜尋與分享</h3>
                    <UButton class="ml-auto" icon="i-heroicons-pencil-square" label="編輯" size="sm" color="primary" variant="outline" @click="seoOpen = true" />
                </div>
                <div class="flex flex-wrap items-start gap-4">
                    <div class="relative aspect-[1200/630] w-full max-w-[14rem] shrink-0 overflow-hidden rounded-lg bg-steel-800 ring-1 ring-steel-500/30">
                        <img v-if="siteImages.og" :src="siteImages.og" alt="分享預覽圖" class="absolute inset-0 h-full w-full object-cover">
                        <span v-else class="absolute inset-0 grid place-items-center px-2 text-center text-xs text-steel-300">未設定分享預覽圖</span>
                    </div>
                    <dl class="grid min-w-0 flex-1 grid-cols-1 gap-3">
                        <InfoItem label="分頁圖示">
                            <span class="flex items-center gap-2">
                                <img :src="siteImages.favicon || '/favicon.ico'" alt="" width="20" height="20" class="h-5 w-5 rounded-sm object-contain">
                                {{ siteSettings.faviconUrl ? '已上傳' : '預設圖示' }}
                            </span>
                        </InfoItem>
                    </dl>
                </div>
                <dl class="mt-3">
                    <InfoItem label="網站描述">
                        <TruncateText :text="siteSettings.description" />
                    </InfoItem>
                </dl>
            </PanelCard>

            <PanelCard class="lg:col-span-2">
                <div class="mb-3 flex flex-wrap items-center gap-2">
                    <h3 class="font-bold text-steel-50">全站公告</h3>
                    <UBadge :label="announcementStatus.label" :color="announcementStatus.active ? 'green' : 'gray'" variant="subtle" />
                    <div class="ml-auto flex items-center gap-3">
                        <!-- 常用的開關直接放在卡片上，不用打開表單 -->
                        <UToggle :model-value="siteSettings.announcementEnabled" :disabled="toggling" aria-label="顯示公告" @update:model-value="toggleAnnouncement" />
                        <UButton icon="i-heroicons-pencil-square" label="編輯" size="sm" color="primary" variant="outline" @click="announcementOpen = true" />
                    </div>
                </div>
                <div v-if="siteSettings.announcementText" class="overflow-hidden rounded-lg">
                    <SiteAnnouncement preview :items="[toSiteAnnouncementItem(siteSettings)]" />
                </div>
                <p v-else class="text-sm text-steel-300">還沒有公告內容，按「編輯」填寫。</p>
                <dl v-if="siteSettings.announcementText" class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <InfoItem label="顯示期間" :value="periodText" />
                    <InfoItem label="連結" :value="siteSettings.announcementLink ? `${siteSettings.announcementLink}（按鈕：${getAnnouncementButtonText(siteSettings)}）` : '無'" />
                </dl>
            </PanelCard>

            <PanelCard class="lg:col-span-2">
                <div class="mb-3 flex flex-wrap items-center gap-2">
                    <h3 class="font-bold text-steel-50">模幣</h3>
                    <UBadge :label="siteSettings.coinRewardEnabled ? '全站回饋中' : '全站回饋已關閉'" :color="siteSettings.coinRewardEnabled ? 'green' : 'gray'" variant="subtle" />
                    <div class="ml-auto flex items-center gap-3">
                        <!-- 常用的開關直接放在卡片上，不用打開表單 -->
                        <UToggle :model-value="siteSettings.coinRewardEnabled" :disabled="toggling" aria-label="全站回饋" @update:model-value="toggleCoinReward" />
                        <UButton icon="i-heroicons-pencil-square" label="編輯" size="sm" color="primary" variant="outline" @click="coinOpen = true" />
                    </div>
                </div>
                <dl class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <InfoItem label="圖示">
                        <span class="flex items-center gap-2">
                            <img :src="siteImages.coin" alt="" width="24" height="24" class="h-6 w-6 object-contain">
                            {{ siteSettings.coinImageUrl ? '已上傳' : '預設圖示' }}
                        </span>
                    </InfoItem>
                    <InfoItem label="全站回饋比例" :value="siteSettings.coinRewardPercent ? formatCoinRewardPercent(siteSettings.coinRewardPercent) + (siteSettings.coinRewardEnabled ? '' : '（已關閉）') : '不回饋'" />
                    <InfoItem label="每筆最多折抵" :value="siteSettings.coinMaxUsePercent ? `商品金額的 ${siteSettings.coinMaxUsePercent}%` : '不能折抵'" />
                </dl>
                <p class="mt-3 text-xs text-steel-300">商品可在上架表單另外設定每件回饋枚數（關閉全站回饋時照送）；1 模幣＝1 元。</p>
                <!-- 全站回饋開啟時公告列會輪播這則回饋公告 -->
                <div v-if="isCoinAnnouncementActive(siteSettings)" class="mt-3 space-y-1">
                    <p class="text-xs text-steel-300">公告列輪播中的回饋公告：</p>
                    <div class="overflow-hidden rounded-lg">
                        <SiteAnnouncement preview :items="[toCoinAnnouncementItem(siteSettings)]" />
                    </div>
                </div>
            </PanelCard>
        </div>

        <SiteSettingsBrandModal v-model="brandOpen" />
        <SiteSettingsSeoModal v-model="seoOpen" />
        <SiteSettingsAnnouncementModal v-model="announcementOpen" />
        <SiteSettingsCoinModal v-model="coinOpen" />
    </main>
</template>

<script setup lang="ts">
import useSiteSettingsAPI from '~/composables/api/useSiteSettingsAPI'
import { formatPeriodText } from '~/utils/coupon'
import { getAnnouncementButtonText, getAnnouncementStatus, isCoinAnnouncementActive, toCoinAnnouncementItem, toSiteAnnouncementItem } from '~/utils/siteSetting'
import { formatCoinRewardPercent } from '~/utils/coin'

usePageSeo(() => ({ title: '網站設定' }))

const { siteSettings, siteImages, setSiteSettings } = useSiteSettings()
const { getSiteSettings, saveSiteSettings } = useSiteSettingsAPI()
const { sendToast } = useMyToast()
const { formatDateYYYYMMDD } = useDate()

const brandOpen = ref(false)
const seoOpen = ref(false)
const announcementOpen = ref(false)
const coinOpen = ref(false)

// 換頁進來時沿用的可能是較早抓的資料，重新讀一次最新設定
onMounted(async () => {
    const latest = await getSiteSettings()
    if (latest) setSiteSettings(latest)
})

const announcementStatus = computed(() => getAnnouncementStatus(siteSettings.value))
const periodText = computed(() => formatPeriodText(siteSettings.value.announcementStartsAt, siteSettings.value.announcementEndsAt, formatDateYYYYMMDD))

// 卡片上的公告開關：讀最新設定只改開關再存；還沒有內容時改開編輯彈窗
const toggling = ref(false)
// 全站回饋開關：以最新設定存檔，只改開關
async function toggleCoinReward(enabled: boolean) {
    if (toggling.value) return
    toggling.value = true
    try {
        const latest = await getSiteSettings()
        if (!latest) return
        const saved = await saveSiteSettings({ ...latest, coinRewardEnabled: enabled })
        if (!saved) return
        setSiteSettings(saved)
        sendToast({ title: enabled ? '已開啟全站回饋' : '已關閉全站回饋', color: 'green', icon: 'i-heroicons-information-circle' })
    } finally {
        toggling.value = false
    }
}
async function toggleAnnouncement(enabled: boolean) {
    if (toggling.value) return
    if (enabled && !siteSettings.value.announcementText) {
        announcementOpen.value = true
        return
    }
    toggling.value = true
    try {
        const latest = await getSiteSettings()
        if (!latest) return
        const saved = await saveSiteSettings({ ...latest, announcementEnabled: enabled })
        if (!saved) return
        setSiteSettings(saved)
        sendToast({ title: enabled ? '已開啟公告' : '已關閉公告', color: 'green', icon: 'i-heroicons-information-circle' })
    } finally {
        toggling.value = false
    }
}
</script>
