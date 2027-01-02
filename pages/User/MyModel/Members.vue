<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="會員管理" icon="i-heroicons-users" />
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>列出所有註冊帳號（含沒下過單的會員）；名稱優先顯示會員自己設定的暱稱，沒設定時顯示登入帳號的名稱。</li>
                <li>成交只算已確認入帳的訂單（待出貨、已出貨、已到店、待面交、已完成），待付款、取消與退款不算；金額是買家實付（含運費、扣掉折抵）。</li>
                <li>勾選會員後可以一次發會員專屬券或送數位套件（Email 未驗證的帳號不能發）；點會員可看訂單、專屬券、用券紀錄與收藏的作品。用券次數包含優惠碼與自動套用的券。</li>
            </ul>
        </section>

        <section aria-label="摘要" class="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <!-- 點卡片切到對應的分頁，看是哪些會員 -->
            <PanelCard
                v-for="tile in summaryTiles"
                :key="tile.label"
                tag="button"
                type="button"
                class="w-full text-left transition hover:ring-main-400/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300 motion-reduce:transition-none"
                :class="{ '!ring-2 !ring-main-400': members && isTileActive(tile) }"
                :aria-pressed="!!members && isTileActive(tile)"
                :disabled="!members"
                @click="applyTile(tile)"
            >
                <p class="flex items-center gap-1 text-sm text-steel-300">{{ tile.label }}<UIcon name="i-heroicons-chevron-right" class="ml-auto h-4 w-4" aria-hidden="true" /></p>
                <p class="mt-1 text-3xl font-bold text-steel-50 tabular-nums">{{ tile.value }}</p>
                <p v-if="tile.hint" class="mt-1 text-xs text-steel-300">{{ tile.hint }}</p>
            </PanelCard>
        </section>

        <PanelCard>
            <div class="mb-3 flex flex-wrap items-center gap-3">
                <UInput v-model="keyword" class="w-full sm:max-w-xs" icon="i-heroicons-magnifying-glass" placeholder="搜尋 Email、暱稱、名稱" :maxlength="QUERY_TEXT_MAX_LENGTH" aria-label="搜尋會員" />
                <USelect v-model="sort" :options="SORT_OPTIONS" class="w-full sm:w-44" aria-label="排序" />
            </div>

            <p v-if="members === null" class="py-16 text-center text-steel-300" role="status">{{ loadFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <CountTabs v-else v-model="tabIndex" :items="tabItems">
                <template #item>
                    <!-- 批次操作列：有勾選才出現，捲動時貼在畫面頂端 -->
                    <div v-if="selectedIds.length" class="sticky top-16 z-10 my-3 flex flex-wrap items-center gap-3 rounded-xl bg-main-900/95 px-3 py-2 ring-1 ring-main-500/60">
                        <span class="text-sm">已勾選 {{ selectedIds.length }} 位</span>
                        <UButton size="sm" color="primary" icon="i-heroicons-gift" label="發優惠券" @click="openGrant(selectedMembers)" />
                        <UButton size="sm" color="primary" variant="soft" icon="i-heroicons-cube-transparent" label="送數位套件" @click="openGrantKit(selectedMembers)" />
                        <UButton size="sm" color="primary" variant="soft" icon="i-heroicons-squares-plus" label="發洞洞樂次數" @click="openGrantPoke(selectedMembers)" />
                        <UButton size="sm" color="gray" variant="ghost" label="取消勾選" class="ml-auto" @click="selectedIds = []" />
                    </div>
                    <div v-else-if="listedSelectable.length" class="my-2 flex">
                        <UButton size="xs" color="gray" variant="ghost" :label="`勾選畫面上的 ${listedSelectable.length} 位`" @click="selectListed" />
                    </div>

                    <p v-if="!filtered.length" class="py-12 text-center text-steel-300">{{ members.length ? '沒有符合的會員' : '還沒有會員' }}</p>
                    <template v-else>
                        <ul class="space-y-2">
                            <li v-for="member in shownMembers" :key="member.userId">
                                <MemberListItem :member="member" :selected="selectedSet.has(member.userId)" @toggle="toggle(member.userId)" @open="openDetail(member)" />
                            </li>
                        </ul>
                        <LoadMoreTrigger :has-more="hasMore" label="載入更多會員" @load="loadMore" />
                    </template>
                </template>
            </CountTabs>
        </PanelCard>

        <MemberDetailModal v-model="showDetail" :member="detailMember" @grant="member => openGrant([member])" />
        <MemberGrantCouponModal v-model="showGrant" :members="grantMembers" @granted="onGranted" />
        <MemberGrantKitModal v-model="showGrantKit" :members="grantMembers" @granted="onKitGranted" />
        <MemberGrantPokeModal v-model="showGrantPoke" :members="grantMembers" @granted="onKitGranted" />
    </main>
</template>

<script setup lang="ts">
import useMemberAPI from "~/composables/api/useMemberAPI"
import type { CouponGrantResult } from "~/types/coupon"
import type { AdminMember } from "~/types/member"
import { COUPON_GRANT_EMAILS_MAX, formatNtd } from "~/utils/coupon"
import { filterMembers, MEMBER_TAB_RECENT, MEMBER_TABS, MEMBER_SORT_CODES, MEMBER_SORTS, sortMembers, summarizeMembers, type MemberSort } from "~/utils/member"
import { QUERY_TEXT_MAX_LENGTH, readQueryOption, readQueryText, tabQueryField } from "~/utils/queryState"
import { isUuid } from "~/utils/uuid"

// 站長會員管理：所有註冊會員的成交、優惠券、收藏統計，可搜尋、排序、批次發會員專屬券與送數位套件
const { getAdminMembers } = useMemberAPI()
const members = ref<AdminMember[] | null>(null)
const loadFailed = ref(false)
//重新整理（例如發券後更新統計）失敗時保留目前的清單，不要讓分頁、搜尋與捲動位置跟著消失；錯誤通知由 fetchApiBase 處理
async function load() {
    const result = await getAdminMembers()
    if (result) members.value = result
    else if (!members.value) loadFailed.value = true
}
onMounted(load)

const SORT_OPTIONS = MEMBER_SORT_CODES.map(code => ({ value: code, label: MEMBER_SORTS[code] }))
const keyword = ref('')
const sort = ref<MemberSort>('newest')
const tabIndex = ref(0)
const detailId = ref('')
useQuerySync({
    tab: tabQueryField(tabIndex, MEMBER_TABS.map(tab => tab.label)),
    q: { state: keyword, defaultValue: '', fromQuery: raw => readQueryText(raw), toQuery: value => value.trim() || undefined },
    sort: { state: sort, defaultValue: 'newest', fromQuery: raw => readQueryOption(raw, MEMBER_SORT_CODES), toQuery: value => value },
    member: { state: detailId, defaultValue: '', fromQuery: (raw) => { const value = readQueryText(raw); return isUuid(value) ? value : undefined }, toQuery: value => value || undefined },
})

//搜尋結果再依分頁篩選；分頁標籤的人數跟著搜尋關鍵字變
const searched = computed(() => filterMembers(members.value ?? [], keyword.value))
const tabItems = computed(() => MEMBER_TABS.map(tab => ({ label: tab.label, count: members.value ? searched.value.filter(tab.match).length : null })))
const filtered = computed(() => sortMembers(searched.value.filter(MEMBER_TABS[tabIndex.value]?.match ?? (() => true)), sort.value))
const { visibleItems: shownMembers, hasMore, loadMore } = useIncrementalList(filtered, {
    stateKey: 'admin-members-visible-count',
    resetOn: [keyword, sort, tabIndex],
})

// 摘要卡片：tab 是點了要切到的分頁，sort 有值時一併換排序（有成交的會員依消費金額排）
interface SummaryTile { label: string, value: string, hint?: string, tab: string, sort?: MemberSort }
const summaryTiles = computed<SummaryTile[]>(() => {
    const summary = members.value ? summarizeMembers(members.value) : null
    const count = (value: number | undefined) => value === undefined ? '–' : value.toLocaleString('en-US')
    return [
        { label: '會員總數', value: count(summary?.total), tab: '全部' },
        { label: MEMBER_TAB_RECENT, value: count(summary?.recent), tab: MEMBER_TAB_RECENT, sort: 'newest' },
        { label: '有成交的會員', value: count(summary?.buyers), hint: summary ? `合計成交 ${formatNtd(summary.paidTotal)}` : undefined, tab: '有成交', sort: 'paid-total' },
    ]
})
const tabIndexOf = (label: string) => Math.max(0, MEMBER_TABS.findIndex(tab => tab.label === label))
const isTileActive = (tile: SummaryTile) => tabIndex.value === tabIndexOf(tile.tab) && !keyword.value.trim()
//切到分頁並清掉搜尋，讓列出的人數跟卡片上的數字一致
function applyTile(tile: SummaryTile) {
    keyword.value = ''
    tabIndex.value = tabIndexOf(tile.tab)
    if (tile.sort) sort.value = tile.sort
}

// 勾選（批次發券、送數位套件）：會寄信、發了收不回，只能勾畫面上看得到、Email 已驗證的會員；API 一次最多 COUPON_GRANT_EMAILS_MAX 位（送禮的 KIT_GRANT_MAX 沿用同一個值）
const { sendToast } = useMyToast()
const selectedIds = ref<string[]>([])
const selectedSet = computed(() => new Set(selectedIds.value))
const selectedMembers = computed(() => filtered.value.filter(member => selectedSet.value.has(member.userId)))
//換搜尋條件或分頁時清掉勾選，避免把已經不在畫面上的會員一起發出去
watch([keyword, tabIndex], () => { selectedIds.value = [] })
const listedSelectable = computed(() => shownMembers.value.filter(member => member.emailVerified).slice(0, COUPON_GRANT_EMAILS_MAX))
function toggle(userId: string) {
    if (selectedSet.value.has(userId)) {
        selectedIds.value = selectedIds.value.filter(id => id !== userId)
        return
    }
    if (!members.value?.find(member => member.userId === userId)?.emailVerified) return
    if (selectedIds.value.length >= COUPON_GRANT_EMAILS_MAX) {
        sendToast({ title: `一次最多勾選 ${COUPON_GRANT_EMAILS_MAX} 位會員`, color: 'red', icon: 'i-heroicons-exclamation-triangle' })
        return
    }
    selectedIds.value = [...selectedIds.value, userId]
}
//勾選畫面上已顯示的會員（例如依「消費金額最高」排序後的前幾名）
function selectListed() {
    selectedIds.value = listedSelectable.value.map(member => member.userId)
}

const detailMember = ref<AdminMember | null>(null)
const showDetail = ref(false)
function openDetail(member: AdminMember) {
    detailMember.value = member
    detailId.value = member.userId
    showDetail.value = true
}
//網址帶 ?member=會員 id 時（例如節慶禮領取紀錄的連結）讀完清單直接打開這位會員；關閉詳細資料時拿掉
watch(showDetail, (open) => { if (!open) detailId.value = '' })
watch([members, detailId], ([list, id]) => {
    if (!list || !id || (showDetail.value && detailMember.value?.userId === id)) return
    const member = list.find(item => item.userId === id)
    if (member) return openDetail(member)
    detailId.value = ''
    sendToast({ title: '找不到這位會員，帳號可能已刪除', color: 'red', icon: 'i-heroicons-exclamation-triangle' })
}, { immediate: true })

const grantMembers = ref<AdminMember[]>([])
const showGrant = ref(false)
function openGrant(list: AdminMember[]) {
    grantMembers.value = list
    showDetail.value = false
    showGrant.value = true
}
const showGrantKit = ref(false)
function openGrantKit(list: AdminMember[]) {
    grantMembers.value = list
    showDetail.value = false
    showGrantKit.value = true
}
const showGrantPoke = ref(false)
function openGrantPoke(list: AdminMember[]) {
    grantMembers.value = list
    showDetail.value = false
    showGrantPoke.value = true
}
//送套件、發洞洞樂次數後清掉勾選（清單本身的資料不受影響，不必重讀）
function onKitGranted() {
    selectedIds.value = []
}
async function onGranted(result: CouponGrantResult) {
    selectedIds.value = []
    if (result.granted) await load()
}

usePageSeo(() => ({ title: '會員管理' }))
</script>
