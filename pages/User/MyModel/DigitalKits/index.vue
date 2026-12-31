<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="數位套件" icon="i-heroicons-cube-transparent" />
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>買就送：在下方「買就送活動」設定套件、期間與活動商品；期間內成立、含活動商品的訂單，你按「確認入帳」時自動送出並寄通知信（每人每盒一份，退款不收回），商品頁與購物車會顯示活動。</li>
                <li>送禮：到<NuxtLink to="/User/MyModel/Members" class="text-main-300 underline">會員管理</NuxtLink>勾選會員後按「送數位套件」，可附一句祝福，收禮者會收到通知信；同一盒每人只能收到一次。</li>
                <li>試玩不會留下進度；收回禮物會一併刪除收禮者的組裝進度與公開展示頁。</li>
                <li>套件內容寫在程式裡（server/kits/），新增一盒的步驟見 docs/digital-kit.md。</li>
            </ul>
        </section>

        <!-- 買就送活動 -->
        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-center gap-2">
                <h2 class="flex-1 text-lg font-bold text-steel-50">買就送活動</h2>
                <UButton color="primary" icon="i-heroicons-plus" label="新增活動" :disabled="!kits?.length" @click="openCampaign(null)" />
            </div>
            <p v-if="campaigns === null" class="text-sm text-steel-300" role="status">{{ campaignsFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <p v-else-if="!campaigns.length" class="text-sm text-steel-300">還沒有活動。</p>
            <ul v-else class="divide-y divide-white/10">
                <li v-for="campaign in campaigns" :key="campaign.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <div class="min-w-0 flex-1">
                        <TruncateText :text="campaign.name" class="font-bold text-steel-50" />
                        <p class="text-xs text-steel-300">
                            送「{{ campaign.kitTitle ?? '已下架的套件' }}」・買家看到「{{ campaign.title }}」・{{ formatPeriodText(campaign.startsAt, campaign.endsAt, formatDateYYYYMMDD) }}・活動商品 {{ campaign.listingIds.length }} 個（上架中 {{ campaign.listedCount }} 個）・已送出 {{ campaign.grantedCount }} 份
                        </p>
                        <p v-if="listingWarning(campaign)" class="mt-0.5 text-xs font-bold text-ochre-300" role="note">{{ listingWarning(campaign) }}</p>
                    </div>
                    <span class="rounded px-2 py-0.5 text-xs font-bold" :class="getKitCampaignStatus(campaign).active ? 'bg-olive-500 text-white' : 'bg-steel-600 text-white'">{{ getKitCampaignStatus(campaign).label }}</span>
                    <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-pencil-square" label="編輯" @click="openCampaign(campaign)" />
                    <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-trash" label="刪除" @click="deleteTarget = campaign" />
                </li>
            </ul>
        </PanelCard>

        <p v-if="kits === null" class="py-16 text-center text-steel-300" role="status">{{ loadFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
        <PanelCard v-for="kit in kits ?? []" :key="kit.slug" class="space-y-4">
            <div class="flex flex-wrap items-start gap-3">
                <div class="min-w-0 flex-1">
                    <h2 class="text-lg font-bold text-steel-50">{{ kit.title }}</h2>
                    <p class="mt-1 text-sm text-steel-300">{{ kit.summary }}</p>
                </div>
                <UButton v-if="!kit.retired" :to="`/User/MyModel/DigitalKits/${kit.slug}`" color="primary" icon="i-heroicons-play" label="試玩" />
            </div>
            <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <InfoItem v-for="stat in statsOf(kit)" :key="stat.label" :label="stat.label">
                    <span class="text-xl font-bold tabular-nums text-steel-50">{{ stat.value }}</span>
                </InfoItem>
            </dl>

            <p v-if="!kit.gifts.length" class="text-sm text-steel-300">還沒送給任何人。</p>
            <ul v-else class="divide-y divide-white/10">
                <li v-for="gift in kit.gifts" :key="gift.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                    <div class="min-w-0 flex-1">
                        <TruncateText :text="gift.nickname || gift.email" class="font-bold text-steel-50" />
                        <p class="text-xs text-steel-300">
                            {{ formatMemberDate(gift.createdAt) }} 送出<template v-if="gift.nickname">・{{ gift.email }}</template>
                        </p>
                        <p v-if="gift.campaignId" class="mt-0.5 text-xs text-ochre-300">
                            買就送：{{ campaignName(gift.campaignId) }}<template v-if="gift.orderNo">・訂單 <NuxtLink :to="getAdminOrderPath(gift.orderNo)" class="text-main-300 underline">{{ gift.orderNo }}</NuxtLink></template>
                        </p>
                        <p v-if="gift.message" class="mt-0.5 text-xs text-steel-300">祝福：{{ gift.message }}</p>
                    </div>
                    <DigitalKitGiftStatusBadge :gift="gift" />
                    <span v-if="gift.shared" class="rounded bg-main-700 px-2 py-0.5 text-xs text-white">已公開展示</span>
                    <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-arrow-uturn-left" label="收回" @click="revokeTarget = gift" />
                </li>
            </ul>
        </PanelCard>

        <DigitalKitCampaignEditModal v-model="showCampaign" :source="editingCampaign" :kits="kits ?? []" @saved="value => campaigns = value" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除這個活動？"
            :description="deleteTarget ? `「${deleteTarget.name}」刪除後，之後確認入帳的訂單不再送禮，前台也不再宣傳；已送出的 ${deleteTarget.grantedCount} 份禮物會保留。只想暫停可以改用停用。` : ''"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="value => { if (!value) deleteTarget = null }"
            @confirm="removeCampaign"
        />
        <ConfirmModal
            :model-value="!!revokeTarget"
            title="收回這份禮物？"
            :description="revokeTarget ? `${revokeTarget.nickname || revokeTarget.email} 的組裝進度與公開展示頁會一併刪除，無法復原。` : ''"
            confirm-label="收回"
            danger
            :loading="revoking"
            @update:model-value="value => { if (!value) revokeTarget = null }"
            @confirm="revoke"
        />
    </main>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { AdminDigitalKit, AdminKitCampaign, AdminKitGift } from '~/types/digitalKit'
import { formatMemberDate } from '~/utils/member'
import { formatPeriodText } from '~/utils/coupon'
import { getKitCampaignListingWarning, getKitCampaignStatus } from '~/utils/kitCampaign'
import { getAdminOrderPath } from '~/utils/order'

// 站長：數位套件清單、試玩入口、每盒送給誰與拆封／完成狀態、收回送錯的禮物
const { getAdminKits, revokeKitGift, getKitCampaigns, deleteKitCampaign } = useDigitalKitAPI()
const { formatDateYYYYMMDD } = useDate()
const kits = ref<AdminDigitalKit[] | null>(null)
const loadFailed = ref(false)
const campaigns = ref<AdminKitCampaign[] | null>(null)
const campaignsFailed = ref(false)
onMounted(async () => {
    const [kitResult, campaignResult] = await Promise.all([getAdminKits(), getKitCampaigns()])
    kits.value = kitResult
    loadFailed.value = !kitResult
    campaigns.value = campaignResult
    campaignsFailed.value = !campaignResult
})

// ---------- 買就送活動 ----------
const showCampaign = ref(false)
const editingCampaign = ref<AdminKitCampaign | null>(null)
function openCampaign(campaign: AdminKitCampaign | null) {
    editingCampaign.value = campaign
    showCampaign.value = true
}
const listingWarning = (campaign: AdminKitCampaign) => getKitCampaignListingWarning(campaign)
const campaignName = (id: number) => campaigns.value ? campaigns.value.find(campaign => campaign.id === id)?.name ?? '已刪除的活動' : '…'
const deleteTarget = ref<AdminKitCampaign | null>(null)
const deleting = ref(false)
async function removeCampaign() {
    if (!deleteTarget.value) return
    deleting.value = true
    const result = await deleteKitCampaign(deleteTarget.value.id)
    deleting.value = false
    if (!result) return
    campaigns.value = result
    deleteTarget.value = null
}

const statsOf = (kit: AdminDigitalKit) => [
    { label: '零件數', value: kit.partCount },
    { label: '已送出', value: kit.gifts.length },
    { label: '已拆封', value: kit.gifts.filter(gift => gift.openedAt).length },
    { label: '已完成', value: kit.gifts.filter(gift => gift.completedAt).length },
]

const revokeTarget = ref<AdminKitGift | null>(null)
const revoking = ref(false)
async function revoke() {
    if (!revokeTarget.value) return
    revoking.value = true
    const result = await revokeKitGift(revokeTarget.value.id)
    revoking.value = false
    if (!result) return
    kits.value = result
    revokeTarget.value = null
}

usePageSeo(() => ({ title: '數位套件' }))
</script>
