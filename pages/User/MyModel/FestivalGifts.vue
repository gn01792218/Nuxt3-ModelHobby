<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="節慶禮" icon="i-heroicons-sparkles" />
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>在期間內，Email 已驗證的會員到領取頁（/gift/網址代碼）自己領取，每人每個活動一次；首頁與商店會顯示橫幅，還沒領的會員頭像有提示。</li>
                <li>禮物可以放數位套件與「指定會員專屬」的優惠券；領取方式可設「只能選一個」或「全部都能領」。</li>
                <li>套件的限量在<NuxtLink to="/User/MyModel/DigitalKits" class="text-main-300 underline">數位套件</NuxtLink>設定（與手動送、買就送合計），送完就不能再選；券停用、過期或用完也不能再領。</li>
                <li>領取不寄通知信，領完直接帶會員去拆禮物或看優惠券；已經有人領過的活動不能刪除，要結束請在編輯裡停用（保留領取紀錄，也避免刪掉後用同一個網址重建讓人重複領）。</li>
            </ul>
        </section>

        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-center gap-2">
                <h2 class="flex-1 text-lg font-bold text-steel-50">活動</h2>
                <UButton color="primary" icon="i-heroicons-plus" label="新增節慶禮" @click="openEdit(null)" />
            </div>
            <p v-if="gifts === null" class="text-sm text-steel-300" role="status">{{ loadFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <p v-else-if="!gifts.length" class="text-sm text-steel-300">還沒有節慶禮。</p>
            <ul v-else class="divide-y divide-white/10">
                <li v-for="gift in gifts" :key="gift.id" class="space-y-2 py-3">
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <div class="min-w-0 flex-1">
                            <TruncateText :text="gift.name" class="font-bold text-steel-50" />
                            <p class="text-xs text-steel-300">
                                會員看到「{{ gift.title }}」・{{ formatPeriodText(gift.startsAt, gift.endsAt, formatDateYYYYMMDD) }}・{{ FESTIVAL_GIFT_MODE_LABELS[gift.mode] }}・已領取 {{ gift.claimCount }} 人
                            </p>
                            <NuxtLink :to="`/gift/${gift.slug}`" class="text-xs text-main-300 underline">/gift/{{ gift.slug }}</NuxtLink>
                        </div>
                        <span class="rounded px-2 py-0.5 text-xs font-bold" :class="getFestivalGiftAdminStatus(gift).active ? 'bg-olive-500 text-white' : 'bg-steel-600 text-white'">{{ getFestivalGiftAdminStatus(gift).label }}</span>
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-eye" label="預覽" @click="previewTarget = gift" />
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-link" label="複製連結" @click="copyText(`${siteUrl}/gift/${gift.slug}`, '領取頁連結')" />
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-users" label="領取紀錄" @click="openClaims(gift, null)" />
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-pencil-square" label="編輯" @click="openEdit(gift)" />
                        <UButton v-if="!gift.claimCount" size="xs" color="gray" variant="soft" icon="i-heroicons-trash" label="刪除" @click="deleteTarget = gift" />
                    </div>
                    <ul class="flex flex-wrap gap-1.5">
                        <li v-for="option in gift.options" :key="option.key" class="rounded px-2 py-0.5 text-xs" :class="option.issue ? 'bg-acent-900 text-acent-100' : 'bg-steel-800 text-steel-100'">
                            {{ option.label }}・<button v-if="option.claimed" type="button" class="underline underline-offset-2 hover:text-white" :aria-label="`已領 ${option.claimed}，查看誰領了「${option.label}」`" @click="openClaims(gift, option.key)">已領 {{ option.claimed }}</button><template v-else>已領 0</template><template v-if="option.issue">・{{ option.issue }}</template>
                        </li>
                    </ul>
                    <p v-if="warning(gift)" class="text-xs font-bold text-ochre-300" role="note">{{ warning(gift) }}</p>
                </li>
            </ul>
        </PanelCard>

        <FestivalGiftEditModal v-model="showEdit" :source="editing" @saved="value => gifts = value" />
        <FestivalGiftClaimsModal :gift="claimsTarget" :option-key="claimsOptionKey" @close="claimsTarget = null" />
        <FestivalGiftPreviewModal :gift="previewTarget" @close="previewTarget = null" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除這個節慶禮？"
            :description="deleteTarget ? `「${deleteTarget.name}」的領取頁會刪除。只想暫停可以改用停用。` : ''"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="value => { if (!value) deleteTarget = null }"
            @confirm="remove"
        />
    </main>
</template>

<script setup lang="ts">
import useFestivalGiftAPI from '~/composables/api/useFestivalGiftAPI'
import type { AdminFestivalGift } from '~/types/festivalGift'
import { formatPeriodText } from '~/utils/coupon'
import { FESTIVAL_GIFT_MODE_LABELS, getFestivalGiftAdminStatus } from '~/utils/festivalGift'

// 站長：節慶禮（例如新年禮）管理：新增／編輯、領取紀錄、每個選項領走幾份與能不能領
const { getAdminFestivalGifts, deleteFestivalGift } = useFestivalGiftAPI()
const { formatDateYYYYMMDD } = useDate()
const { copyText } = useCopyText()
const { public: { siteUrl } } = useRuntimeConfig()
const gifts = ref<AdminFestivalGift[] | null>(null)
const loadFailed = ref(false)
onMounted(async () => {
    const result = await getAdminFestivalGifts()
    gifts.value = result
    loadFailed.value = !result
})

// 還沒結束、沒停用的活動：選項都不能領，或只能選一個時只剩一個能選，就提醒
function warning(gift: AdminFestivalGift): string | null {
    if (!gift.isActive || new Date(gift.endsAt).getTime() <= Date.now()) return null
    const open = gift.options.filter(option => !option.issue).length
    if (!open) return '所有禮物都不能領了（送完、下架或券已結束），會員進領取頁會領不到；請補限量或換禮物'
    if (gift.mode === 'one' && open === 1) return '只剩一個禮物能選'
    return null
}

const showEdit = ref(false)
const editing = ref<AdminFestivalGift | null>(null)
function openEdit(gift: AdminFestivalGift | null) {
    editing.value = gift
    showEdit.value = true
}
const claimsTarget = ref<AdminFestivalGift | null>(null)
//點選項的「已領 N」時只列出領了這個選項的紀錄；點「領取紀錄」按鈕列出全部
const claimsOptionKey = ref<string | null>(null)
function openClaims(gift: AdminFestivalGift, optionKey: string | null) {
    claimsOptionKey.value = optionKey
    claimsTarget.value = gift
}
const previewTarget = ref<AdminFestivalGift | null>(null)
const deleteTarget = ref<AdminFestivalGift | null>(null)
const deleting = ref(false)
async function remove() {
    if (!deleteTarget.value) return
    deleting.value = true
    const result = await deleteFestivalGift(deleteTarget.value.id)
    deleting.value = false
    if (!result) return
    gifts.value = result
    deleteTarget.value = null
}

usePageSeo(() => ({ title: '節慶禮' }))
</script>
