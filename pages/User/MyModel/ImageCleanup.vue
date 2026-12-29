<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="圖片清理" icon="i-heroicons-photo" />
            <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>掃描 R2 上資料庫沒有引用的圖片（模型、完成資訊、商品的圖片與描述插圖、常用上架訊息、商品狀況文字、浮水印 Logo、網站設定的圖片都會比對）。</li>
                <li>上傳不到 1 天的檔案不列入，避免刪到表單還沒存檔的圖片。</li>
                <li>勾選的圖片先移到垃圾區，網站上就不會再用到；垃圾區放滿 30 天才能永久刪除，在那之前都能還原。</li>
            </ul>
            <div class="flex flex-wrap items-center gap-3">
                <UButton icon="i-heroicons-magnifying-glass" :loading="scanning" :disabled="busy || loadingSaved" :label="scanLabel" @click="scan" />
                <p class="text-sm text-steel-300" role="status">{{ scanStatusText }}</p>
            </div>
        </section>

        <section>
            <p v-if="result?.recentCount" class="mb-2 text-sm text-steel-300">另有 {{ result.recentCount }} 個未被引用的檔案上傳不到 1 天，暫不列入。</p>
            <CountTabs v-model="tabIndex" :items="tabItems">
                <template #orphans>
                    <p v-if="!result" class="py-8 text-center text-steel-300">{{ pendingText }}</p>
                    <p v-else-if="!orphans.length" class="py-8 text-center text-steel-300">沒有找到廢圖</p>
                    <template v-else>
                        <div class="mb-3 flex flex-wrap items-center gap-3">
                            <UCheckbox :model-value="isAllSelected(orphanSelection, orphans)" :indeterminate="isPartlySelected(orphanSelection, orphans)" label="全選" @update:model-value="(value: boolean) => selectAll(orphanSelection, orphans, value)" />
                            <span class="text-sm text-steel-300">已選 {{ orphanSelection.size }} 個（{{ formatFileSize(selectedSize(orphanSelection, orphans)) }}）</span>
                            <UButton class="ml-auto" icon="i-heroicons-trash" color="primary" :disabled="!orphanSelection.size || scanning" label="移到垃圾區" @click="confirmTrashOpen = true" />
                        </div>
                        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                            <R2CleanupObjectCard v-for="item in visibleOrphans" :key="getR2CleanupItemId(item)" :item="item" :selected="orphanSelection.has(getR2CleanupItemId(item))" @toggle="toggle(orphanSelection, item)">
                                <p>上傳於 {{ formatDate(item.lastModified) }}</p>
                            </R2CleanupObjectCard>
                        </div>
                        <LoadMoreTrigger :has-more="hasMoreOrphans" @load="loadMoreOrphans" />
                    </template>
                </template>
                <template #trash>
                    <p v-if="!result" class="py-8 text-center text-steel-300">{{ pendingText }}</p>
                    <p v-else-if="!trash.length" class="py-8 text-center text-steel-300">垃圾區是空的</p>
                    <template v-else>
                        <div class="mb-3 flex flex-wrap items-center gap-3">
                            <UCheckbox :model-value="isAllSelected(trashSelection, trash)" :indeterminate="isPartlySelected(trashSelection, trash)" label="全選" @update:model-value="(value: boolean) => selectAll(trashSelection, trash, value)" />
                            <span class="text-sm text-steel-300">已選 {{ trashSelection.size }} 個</span>
                            <div class="ml-auto flex flex-wrap gap-2">
                                <UButton icon="i-heroicons-arrow-uturn-left" color="primary" variant="outline" :disabled="!trashSelection.size || scanning" :loading="restoring" label="還原" @click="restore" />
                                <UButton icon="i-heroicons-x-circle" color="red" :disabled="!expiredCount || scanning" :label="`永久刪除已滿 30 天的檔案（${expiredCount}）`" @click="confirmPurgeOpen = true" />
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                            <R2CleanupObjectCard v-for="item in visibleTrash" :key="getR2CleanupItemId(item)" :item="item" :selected="trashSelection.has(getR2CleanupItemId(item))" @toggle="toggle(trashSelection, item)">
                                <p v-if="item.expired" class="font-bold text-acent-300">已滿 30 天，可永久刪除</p>
                                <p v-else>{{ formatDate(getTrashPurgeDate(item.lastModified).toISOString()) }} 後可永久刪除</p>
                            </R2CleanupObjectCard>
                        </div>
                        <LoadMoreTrigger :has-more="hasMoreTrash" @load="loadMoreTrash" />
                    </template>
                </template>
            </CountTabs>
        </section>

        <ConfirmModal
            v-model="confirmTrashOpen"
            title="移到垃圾區"
            :description="`確定把選取的 ${orphanSelection.size} 個檔案移到垃圾區？送出時會再檢查一次，若已被引用或剛上傳就會略過；30 天內都能還原。`"
            confirm-label="移到垃圾區"
            :loading="moving"
            @confirm="moveSelectedToTrash"
        />
        <ConfirmModal
            v-model="confirmPurgeOpen"
            title="永久刪除"
            :description="`確定永久刪除垃圾區內已滿 30 天的 ${expiredCount} 個檔案？刪除後無法復原。`"
            confirm-label="永久刪除"
            danger
            :loading="purging"
            @confirm="purge"
        />
    </main>
</template>

<script setup lang="ts">
import useR2CleanupAPI, { type R2CleanupScanResult } from '~/composables/api/useR2CleanupAPI'
import { formatFileSize, getR2CleanupItemId, getTrashPurgeDate, R2_CLEANUP_BATCH_LIMIT, type R2CleanupItem, type R2CleanupObject } from '~/utils/r2Cleanup'

const { getSavedR2Cleanup, scanR2Cleanup, moveToTrash, restoreFromTrash, purgeExpiredTrash } = useR2CleanupAPI()
const { sendToast } = useMyToast()

const result = ref<R2CleanupScanResult | null>(null)
const loadingSaved = ref(true)
const loadFailed = ref(false)
const scanning = ref(false)
const scanFailed = ref(false)
const moving = ref(false)
const restoring = ref(false)
const purging = ref(false)
const confirmTrashOpen = ref(false)
const confirmPurgeOpen = ref(false)
const tabIndex = ref(0)
const orphanSelection = ref(new Set<string>())
const trashSelection = ref(new Set<string>())

const orphans = computed(() => result.value?.orphans ?? [])
const trash = computed(() => result.value?.trash ?? [])
// 還沒有任何結果可顯示時的說明；有上次結果時一律繼續顯示，掃描完成才換成新的
const pendingText = computed(() => {
    if (loadingSaved.value) return '讀取上次掃描結果中…'
    if (scanning.value) return '掃描中…'
    if (scanFailed.value) return '掃描失敗，請按「重新掃描」再試一次'
    if (loadFailed.value) return '讀取上次掃描結果失敗，請重新整理頁面，或按「重新掃描」'
    return '尚未掃描，請按「開始掃描」查看'
})
const scanLabel = computed(() => result.value || scanFailed.value || loadFailed.value ? '重新掃描' : '開始掃描')
const scanStatusText = computed(() => {
    if (!result.value) return ''
    const lastScan = `上次掃描：${new Date(result.value.scannedAt).toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}`
    if (scanning.value) return `${lastScan}，更新中…`
    if (scanFailed.value) return `${lastScan}（這次更新失敗，以下仍是上次的結果）`
    return lastScan
})
const busy = computed(() => moving.value || restoring.value || purging.value)
const expiredCount = computed(() => trash.value.filter(item => item.expired).length)
// 沒有掃描結果時數量傳 null 顯示「–」，避免看起來像已掃描且是空的
const tabItems = computed(() => [
    { label: '疑似廢圖', count: result.value ? orphans.value.length : null, slot: 'orphans' },
    { label: '垃圾區', count: result.value ? trash.value.length : null, slot: 'trash' },
])

const { visibleItems: visibleOrphans, hasMore: hasMoreOrphans, loadMore: loadMoreOrphans } = useIncrementalList(orphans, { stateKey: 'r2-cleanup-orphans', resetOn: [result] })
const { visibleItems: visibleTrash, hasMore: hasMoreTrash, loadMore: loadMoreTrash } = useIncrementalList(trash, { stateKey: 'r2-cleanup-trash', resetOn: [result] })

function formatDate(value: string) {
    return new Date(value).toLocaleDateString('zh-TW')
}

function toggle(selection: Ref<Set<string>> | Set<string>, item: R2CleanupObject) {
    const set = unref(selection)
    const id = getR2CleanupItemId(item)
    if (set.has(id)) set.delete(id)
    else set.add(id)
}
function isAllSelected(selection: Set<string>, items: R2CleanupObject[]) {
    return items.length > 0 && items.every(item => selection.has(getR2CleanupItemId(item)))
}
function isPartlySelected(selection: Set<string>, items: R2CleanupObject[]) {
    return selection.size > 0 && !isAllSelected(selection, items)
}
function selectAll(selection: Set<string>, items: R2CleanupObject[], value: boolean) {
    selection.clear()
    if (value) items.forEach(item => selection.add(getR2CleanupItemId(item)))
}
function selectedSize(selection: Set<string>, items: R2CleanupObject[]) {
    return items.reduce((sum, item) => sum + (selection.has(getR2CleanupItemId(item)) ? item.size : 0), 0)
}
function selectedItems(selection: Set<string>, items: R2CleanupObject[]): R2CleanupItem[] {
    return items.filter(item => selection.has(getR2CleanupItemId(item))).map(({ bucket, key }) => ({ bucket, key }))
}
function chunk<T>(items: T[]): T[][] {
    const chunks: T[][] = []
    for (let i = 0; i < items.length; i += R2_CLEANUP_BATCH_LIMIT) chunks.push(items.slice(i, i + R2_CLEANUP_BATCH_LIMIT))
    return chunks
}

onMounted(async () => {
    const saved = await getSavedR2Cleanup()
    loadingSaved.value = false
    if (saved) result.value = saved.scan
    else loadFailed.value = true
})

// 更新後清單裡已經沒有的檔案不能留在勾選裡
function keepExisting(selection: Set<string>, items: R2CleanupObject[]) {
    return new Set(items.map(getR2CleanupItemId).filter(id => selection.has(id)))
}

// 掃描中保留上次結果（移動、還原、刪除按鈕停用），成功才換成新結果；失敗時舊結果照樣顯示，server 執行操作時會重新判斷
async function scan() {
    scanFailed.value = false
    scanning.value = true
    const data = await scanR2Cleanup()
    scanning.value = false
    if (!data) {
        scanFailed.value = true
        return
    }
    result.value = data
    orphanSelection.value = keepExisting(orphanSelection.value, data.orphans)
    trashSelection.value = keepExisting(trashSelection.value, data.trash)
}

// 批次操作結束後的通知：全部成功發綠色；中途失敗時錯誤通知已由 fetchApiBase 發出，有部分完成才補一則黃色說明
function notifyBatchResult(title: string, failed: boolean, done: number, description?: string) {
    if (!failed) {
        sendToast({ title, description, color: 'green', icon: 'i-heroicons-information-circle' })
        return
    }
    if (!done) return
    sendToast({ title: `${title}，其餘批次失敗`, description, color: 'ochre', icon: 'i-heroicons-exclamation-triangle' })
}

// 分批送出（每批上限見 R2_CLEANUP_BATCH_LIMIT），某批失敗就停下，已完成的批次照樣生效
async function moveSelectedToTrash() {
    moving.value = true
    let moved = 0
    let skipped = 0
    let failed = false
    for (const items of chunk(selectedItems(orphanSelection.value, orphans.value))) {
        const res = await moveToTrash(items)
        if (!res) {
            failed = true
            break
        }
        moved += res.moved
        skipped += res.skipped
    }
    moving.value = false
    confirmTrashOpen.value = false
    notifyBatchResult(`已移到垃圾區 ${moved} 個檔案`, failed, moved + skipped, skipped ? `${skipped} 個已被引用或剛上傳，已略過` : undefined)
    await scan()
}

async function restore() {
    restoring.value = true
    let restored = 0
    let skipped = 0
    let failed = false
    for (const items of chunk(selectedItems(trashSelection.value, trash.value))) {
        const res = await restoreFromTrash(items)
        if (!res) {
            failed = true
            break
        }
        restored += res.restored
        skipped += res.skipped
    }
    restoring.value = false
    notifyBatchResult(`已還原 ${restored} 個檔案`, failed, restored + skipped)
    await scan()
}

async function purge() {
    purging.value = true
    const res = await purgeExpiredTrash()
    purging.value = false
    confirmPurgeOpen.value = false
    if (res) sendToast({ title: `已永久刪除 ${res.purged} 個檔案`, color: 'green', icon: 'i-heroicons-information-circle' })
    await scan()
}
</script>
