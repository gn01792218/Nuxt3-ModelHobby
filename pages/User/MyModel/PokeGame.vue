<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="洞洞樂" icon="i-heroicons-squares-plus" />
            <ul class="list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>設定好獎項後按「開盤」，系統隨機把獎品排進洞裡，全站會員戳同一盤，獎品被戳走就沒了；同時只能有一盤開放中，最後一洞戳完自動結束。</li>
                <li>開盤前可以無限次「試玩」看看效果（不寫資料庫、不發獎）；功能還沒開放時，只有你看得到這一頁與試玩。</li>
                <li>每個獎項可以勾「大獎」：大獎還在、剩下的洞又不多時，主選單的洞洞樂才亮紅點；大獎都被戳走時這裡會提醒你加碼（新獎品隨機放進還沒戳開的銘謝惠顧洞）或結束這一盤。也可以設「最後一洞獎」，讓大家有理由把整盤戳完。</li>
                <li>優惠券與數位套件戳中就自動發出；實體獎品會自動附到得主下一筆需要寄送或面交的訂單，訂單管理會標「附洞洞樂獎品」提醒一起包，訂單出貨就自動標成已寄出。另外寄出時才到「中獎名單」按「另外寄出了」。</li>
                <li>次數：訂單確認入帳時依商品金額（扣掉優惠、不含運費與加購金額）送，打開金錢加購時再加上加購的次數，退款時收回（已用掉的扣成負數）；也可以在<NuxtLink to="/User/MyModel/Members" class="text-main-300 underline">會員管理</NuxtLink>勾選會員手動發。</li>
            </ul>
        </section>

        <!-- 開放設定 -->
        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-center gap-2">
                <h2 class="flex-1 text-lg font-bold text-steel-50">開放設定</h2>
                <span class="rounded px-2 py-0.5 text-xs font-bold" :class="siteSettings.pokeGameEnabled ? 'bg-olive-500 text-white' : 'bg-steel-600 text-white'">{{ siteSettings.pokeGameEnabled ? '已開放' : '未開放' }}</span>
            </div>
            <form class="flex flex-wrap items-end gap-3" @submit.prevent="saveSettings">
                <UCheckbox v-model="settingsForm.enabled" label="開放給會員（主選單出現「洞洞樂」，結帳與訂單頁顯示可獲得的次數）" class="basis-full" />
                <MyFormGroup label="訂單商品金額每滿幾元送 1 次（留空不送）" class="w-64">
                    <MyInput v-model="settingsForm.spendPerChance" type="number" inputmode="numeric" min="1" placeholder="例如 1000" />
                </MyFormGroup>
                <fieldset class="basis-full space-y-2 rounded border border-white/10 p-3">
                    <legend class="px-1 text-sm font-bold text-steel-100">金錢加購</legend>
                    <UCheckbox v-model="settingsForm.buyEnabled" label="結帳時可以加購洞洞樂（付多少，確認入帳後拿回同額購物金，再送 1 次）" />
                    <div class="flex flex-wrap gap-3">
                        <MyFormGroup label="加購一次的價格（元）" class="w-44">
                            <MyInput v-model="settingsForm.buyPrice" type="number" inputmode="numeric" min="1" :disabled="!settingsForm.buyEnabled" />
                        </MyFormGroup>
                        <MyFormGroup label="每筆訂單最多加購幾次" class="w-44">
                            <MyInput v-model="settingsForm.buyMaxPerOrder" type="number" inputmode="numeric" min="1" :disabled="!settingsForm.buyEnabled" />
                        </MyFormGroup>
                    </div>
                    <p class="text-xs text-steel-300">購物金下次結帳自動折抵商品金額（不折運費、不能再拿來加購、不過期）；退款時加購的錢退回、送的購物金與次數一起收回。</p>
                </fieldset>
                <UButton type="submit" color="primary" label="儲存設定" :loading="savingSettings" :disabled="!settingsDirty" />
                <p v-if="settingsError" class="basis-full text-sm font-bold text-acent-300" role="alert">{{ settingsError }}</p>
                <p v-else-if="settingsForm.enabled && !openBoard" class="basis-full text-sm font-bold text-ochre-300" role="note">目前沒有開放中的盤面，會員進洞洞樂頁會看到上一盤的結果（或「目前沒有開放」），記得開盤。</p>
            </form>
        </PanelCard>

        <!-- 盤面 -->
        <PanelCard class="space-y-3">
            <div class="flex flex-wrap items-center gap-2">
                <h2 class="flex-1 text-lg font-bold text-steel-50">盤面</h2>
                <UButton v-if="siteSettings.pokeGameEnabled" to="/poke" color="gray" variant="soft" icon="i-heroicons-arrow-top-right-on-square" label="看前台" />
                <UButton color="primary" icon="i-heroicons-plus" label="新增盤面" @click="openEdit(null)" />
            </div>
            <p v-if="boards === null" class="text-sm text-steel-300" role="status">{{ loadFailed ? '讀取失敗，請重新整理頁面再試一次' : '讀取中…' }}</p>
            <p v-else-if="!boards.length" class="text-sm text-steel-300">還沒有盤面，按「新增盤面」設定第一盤的獎項。</p>
            <ul v-else class="divide-y divide-white/10">
                <li v-for="board in boards" :key="board.id" class="space-y-2 py-3">
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <div class="min-w-0 flex-1">
                            <TruncateText :text="board.name" class="font-bold text-steel-50" />
                            <p class="text-xs text-steel-300">
                                會員看到「{{ board.title }}」・{{ board.holeCount }} 洞・已戳 {{ board.pokedCount }} 洞・{{ board.perUserLimit ? `每人最多 ${board.perUserLimit} 洞` : '每人不限' }}
                                <template v-if="board.openedAt">・{{ formatOrderTime(board.openedAt) }} 開盤</template>
                                <template v-if="board.closedAt">・{{ formatOrderTime(board.closedAt) }} 結束</template>
                            </p>
                        </div>
                        <span class="rounded px-2 py-0.5 text-xs font-bold" :class="STATUS_CLASSES[board.status]">{{ POKE_BOARD_STATUS_LABELS[board.status] }}</span>
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-play" label="試玩" @click="testTarget = board" />
                        <UButton v-if="board.status !== 'draft'" size="xs" color="gray" variant="soft" icon="i-heroicons-trophy" :label="board.todoCount ? `中獎名單（${board.todoCount} 待處理）` : '中獎名單'" :class="{ 'ring-1 ring-ochre-400': board.todoCount }" @click="winsTarget = board" />
                        <UButton size="xs" color="gray" variant="soft" icon="i-heroicons-pencil-square" label="編輯" @click="openEdit(board)" />
                        <UButton v-if="board.status === 'draft'" size="xs" color="primary" icon="i-heroicons-rocket-launch" label="開盤" @click="openTarget = board" />
                        <UButton v-if="board.status === 'open'" size="xs" color="gray" variant="soft" icon="i-heroicons-sparkles" label="加碼" @click="boostTarget = board" />
                        <UButton v-if="board.status === 'open'" size="xs" color="gray" variant="soft" icon="i-heroicons-stop" label="結束這一盤" @click="closeTarget = board" />
                        <UButton v-if="!board.pokedCount" size="xs" color="gray" variant="soft" icon="i-heroicons-trash" label="刪除" @click="deleteTarget = board" />
                    </div>
                    <!-- 大獎都被戳走了：提醒加碼或結束這一盤，避免盤面卡住 -->
                    <div v-if="board.status === 'open' && arePokeGrandPrizesGone(board.prizes)" class="flex flex-wrap items-center gap-2 rounded-lg bg-ochre-950/60 px-3 py-2 text-sm text-ochre-100 ring-1 ring-ochre-700/60" role="note">
                        <UIcon name="i-heroicons-exclamation-triangle" class="h-4 w-4 shrink-0 text-ochre-300" aria-hidden="true" />
                        <span class="min-w-0 flex-1">大獎都被戳走了，剩下的洞可能比較少人想戳：可以加碼放新獎品，或結束這一盤、開新的一盤。</span>
                        <UButton size="xs" color="primary" icon="i-heroicons-sparkles" label="加碼" @click="boostTarget = board" />
                        <UButton size="xs" color="gray" variant="soft" label="結束這一盤" @click="closeTarget = board" />
                    </div>
                    <ul class="flex flex-wrap gap-1.5">
                        <li v-for="prize in board.prizes" :key="prize.id" class="rounded px-2 py-0.5 text-xs" :class="prize.issue ? 'bg-acent-900 text-acent-100' : 'bg-steel-800 text-steel-100'">
                            <template v-if="prize.isGrand">★ </template><template v-if="prize.isBoost">加碼・</template><template v-if="prize.isLastHole">最後一洞獎・</template>{{ prize.tier }}・{{ prize.name }}（{{ POKE_PRIZE_TYPE_LABELS[prize.type] }}）×{{ prize.quantity }}<template v-if="board.status !== 'draft'">・已戳中 {{ prize.won }}</template><template v-if="prize.issue">・{{ prize.issue }}</template>
                        </li>
                        <li class="rounded bg-steel-800 px-2 py-0.5 text-xs text-steel-100">{{ POKE_MISS_LABEL }} ×{{ countPokeMissHoles(board.holeCount, board.prizes) }}</li>
                    </ul>
                </li>
            </ul>
        </PanelCard>

        <PokeEditModal v-model="showEdit" :source="editing" @saved="onSaved" />
        <PokeBoostModal :board="boostTarget" @close="boostTarget = null" @saved="onSaved" />
        <PokeWinsModal :board="winsTarget" @close="winsTarget = null" @changed="reload" />
        <PokeTestPlayModal :board="testTarget" @close="testTarget = null" />
        <ConfirmModal
            :model-value="!!openTarget"
            title="確定開盤？"
            :description="openTarget ? `「${openTarget.title}」開盤後，獎品會隨機排進 ${openTarget.holeCount} 個洞裡，洞數與獎項就不能再改。${siteSettings.pokeGameEnabled ? '會員馬上就能開始戳。' : '功能還沒開放，開放後會員才看得到。'}` : ''"
            confirm-label="開盤"
            :loading="acting"
            @update:model-value="value => { if (!value) openTarget = null }"
            @confirm="act(openTarget, openPokeBoard, () => openTarget = null, '已開盤')"
        >
            <ul v-if="openIssues.length" class="space-y-1 text-sm font-bold text-acent-700 dark:text-acent-300">
                <li v-for="issue in openIssues" :key="issue">{{ issue }}</li>
                <li class="font-normal text-steel-600 dark:text-steel-300">這些獎品戳中時會記成「待站長處理」，建議先修正再開盤。</li>
            </ul>
        </ConfirmModal>
        <ConfirmModal
            :model-value="!!closeTarget"
            title="結束這一盤？"
            :description="closeTarget ? `「${closeTarget.title}」還有 ${closeTarget.holeCount - closeTarget.pokedCount} 洞沒戳，結束後就不能再戳，前台會顯示這一盤的結果。會員的次數會留著下一盤用。${closeTarget.prizes.some(prize => prize.isLastHole) && !closeTarget.lastPrizeAwarded ? '最後一洞獎不會發出。' : ''}` : ''"
            confirm-label="結束"
            danger
            :loading="acting"
            @update:model-value="value => { if (!value) closeTarget = null }"
            @confirm="act(closeTarget, closePokeBoard, () => closeTarget = null, '已結束這一盤')"
        />
        <ConfirmModal
            :model-value="!!deleteTarget"
            title="刪除這一盤？"
            :description="deleteTarget ? `「${deleteTarget.name}」的獎項設定與海報會刪除。` : ''"
            confirm-label="刪除"
            danger
            :loading="acting"
            @update:model-value="value => { if (!value) deleteTarget = null }"
            @confirm="act(deleteTarget, deletePokeBoard, () => deleteTarget = null, '已刪除')"
        />
    </main>
</template>

<script setup lang="ts">
import usePokeGameAPI from '~/composables/api/usePokeGameAPI'
import type { AdminPokeBoard, PokeBoardStatus } from '~/types/pokeGame'
import { formatOrderTime } from '~/utils/order'
import type { SiteSettings } from '~/utils/siteSetting'
import { arePokeGrandPrizesGone, countPokeMissHoles, parsePokeSettingsInput, POKE_BOARD_STATUS_LABELS, POKE_MISS_LABEL, POKE_PRIZE_TYPE_LABELS } from '~/utils/pokeGame'

// 站長：洞洞樂管理（開放設定、盤面新增／編輯／試玩／開盤／結束、中獎名單）
const { getAdminPokeBoards, savePokeSettings, openPokeBoard, closePokeBoard, deletePokeBoard } = usePokeGameAPI()
const { siteSettings, setSiteSettings } = useSiteSettings()
const { sendToast } = useMyToast()

const STATUS_CLASSES: Record<PokeBoardStatus, string> = { draft: 'bg-main-700 text-white', open: 'bg-olive-500 text-white', closed: 'bg-steel-600 text-white' }

const boards = ref<AdminPokeBoard[] | null>(null)
const loadFailed = ref(false)
async function reload() {
    const result = await getAdminPokeBoards()
    if (result) boards.value = result
    loadFailed.value = !result && !boards.value
}
onMounted(reload)
const openBoard = computed(() => boards.value?.find(board => board.status === 'open') ?? null)

// 開放設定：存在網站設定那一筆，儲存後整份網站設定直接換掉（主選單入口立即出現或消失）
type NumberField = number | string | null
function toSettingsForm(settings: SiteSettings) {
    return {
        enabled: settings.pokeGameEnabled,
        spendPerChance: settings.pokeSpendPerChance as NumberField,
        buyEnabled: settings.pokeBuyEnabled,
        buyPrice: settings.pokeBuyPrice as NumberField,
        buyMaxPerOrder: settings.pokeBuyMaxPerOrder as NumberField,
    }
}
const toNumber = (value: NumberField) => value === null || value === '' ? null : Number(value)
const settingsForm = ref(toSettingsForm(siteSettings.value))
watch(siteSettings, settings => { settingsForm.value = toSettingsForm(settings) })
function toSettingsPayload() {
    const form = settingsForm.value
    return { enabled: form.enabled, spendPerChance: toNumber(form.spendPerChance), buyEnabled: form.buyEnabled, buyPrice: toNumber(form.buyPrice), buyMaxPerOrder: toNumber(form.buyMaxPerOrder) }
}
const settingsDirty = computed(() => {
    const saved = siteSettings.value
    const payload = toSettingsPayload()
    return payload.enabled !== saved.pokeGameEnabled || payload.spendPerChance !== saved.pokeSpendPerChance || payload.buyEnabled !== saved.pokeBuyEnabled
        || payload.buyPrice !== saved.pokeBuyPrice || payload.buyMaxPerOrder !== saved.pokeBuyMaxPerOrder
})
const settingsError = ref('')
const savingSettings = ref(false)
async function saveSettings() {
    const parsed = parsePokeSettingsInput(toSettingsPayload())
    settingsError.value = parsed.error ?? ''
    if (parsed.error !== undefined) return
    savingSettings.value = true
    const saved = await savePokeSettings(parsed.data)
    savingSettings.value = false
    if (!saved) return
    setSiteSettings(saved)
    sendToast({ title: saved.pokeGameEnabled ? '已儲存，洞洞樂開放中' : '已儲存，洞洞樂未開放', color: 'green', icon: 'i-heroicons-information-circle' })
}

const showEdit = ref(false)
const editing = ref<AdminPokeBoard | null>(null)
function openEdit(board: AdminPokeBoard | null) {
    editing.value = board
    showEdit.value = true
}
function onSaved(value: AdminPokeBoard[]) {
    boards.value = value
}
const winsTarget = ref<AdminPokeBoard | null>(null)
const testTarget = ref<AdminPokeBoard | null>(null)
const boostTarget = ref<AdminPokeBoard | null>(null)
const openTarget = ref<AdminPokeBoard | null>(null)
const closeTarget = ref<AdminPokeBoard | null>(null)
const deleteTarget = ref<AdminPokeBoard | null>(null)
const openIssues = computed(() => openTarget.value?.prizes.flatMap(prize => prize.issue ? [`${prize.tier}「${prize.name}」：${prize.issue}`] : []) ?? [])

const acting = ref(false)
async function act(board: AdminPokeBoard | null, request: (id: number) => Promise<AdminPokeBoard[] | null>, done: () => void, message: string) {
    if (!board) return
    acting.value = true
    const result = await request(board.id)
    acting.value = false
    if (!result) return
    boards.value = result
    done()
    sendToast({ title: message, color: 'green', icon: 'i-heroicons-information-circle' })
}

usePageSeo(() => ({ title: '洞洞樂' }))
</script>
