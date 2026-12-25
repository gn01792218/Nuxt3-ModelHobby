<template>
    <main class="space-y-6">
        <section>
            <SectionTitle title="模型選項設定" icon="i-heroicons-tag" />
            <ul class="mb-4 list-disc space-y-1 pl-5 text-sm text-steel-300">
                <li>管理模型表單與篩選用的品牌、比例、題材選項；新增模型時也可以在下拉選單旁直接新增。</li>
                <li>改名會一併更新使用這個選項的模型；還有模型使用的選項不能刪除，要先把那些模型改成其他選項。</li>
                <li>「系統保留」的選項（無比例、其他）位置固定、不能修改或刪除。</li>
            </ul>
        </section>

        <p v-if="loading" class="py-8 text-center text-steel-300">載入中…</p>
        <p v-else-if="!adminData" class="py-8 text-center text-steel-300">
            載入失敗，<button type="button" class="text-acent-300 underline" @click="load">重新載入</button>
        </p>
        <section v-else class="space-y-4">
            <CountTabs v-model="tabIndex" :items="tabs" />
            <div class="flex flex-wrap items-center gap-3">
                <UButton icon="i-heroicons-plus" color="primary" :label="`新增${currentLabel}`" :disabled="busy || isFull" @click="openEditor(null)" />
                <p v-if="isFull" class="text-sm text-steel-300">已達 {{ MODEL_OPTION_MAX_COUNT }} 個上限，要新增請先刪除不用的{{ currentLabel }}。</p>
            </div>

            <PanelCard tag="ul" class="divide-y divide-steel-500/30 !p-0">
                <ModelOptionRow v-for="option in reservedOf('first')" :key="`first-${option.name}`" :name="option.name" :usage-count="option.usageCount" reserved />
                <ModelOptionRow
                    v-for="(option, index) in currentItems"
                    :key="option.id"
                    :name="option.name"
                    :usage-count="option.usageCount"
                    :can-move-up="index > 0"
                    :can-move-down="index < currentItems.length - 1"
                    :disabled="busy"
                    @move="offset => move(index, offset)"
                    @rename="openEditor(option)"
                    @delete="deleteTarget = option"
                />
                <li v-if="!currentItems.length" class="px-4 py-6 text-center text-sm text-steel-300">還沒有自訂的{{ currentLabel }}</li>
                <ModelOptionRow v-for="option in reservedOf('last')" :key="`last-${option.name}`" :name="option.name" :usage-count="option.usageCount" reserved />
            </PanelCard>
        </section>

        <ModelOptionEditModal v-model="editorOpen" :kind="currentKind" :option="editingOption" @saved="(_, data) => { if (data) adminData = data }" />
        <ConfirmModal
            :model-value="!!deleteTarget"
            :title="`刪除${currentLabel}「${deleteTarget?.name ?? ''}」？`"
            description="刪除後模型表單與篩選就不會再出現這個選項。"
            confirm-label="刪除"
            danger
            :loading="deleting"
            @update:model-value="(open) => { if (!open) deleteTarget = null }"
            @confirm="confirmDelete"
        />
    </main>
</template>

<script setup lang="ts">
import useModelOptionAPI from '~/composables/api/useModelOptionAPI'
import { MODEL_OPTION_KINDS, MODEL_OPTION_LABELS, MODEL_OPTION_MAX_COUNT, moveItem, type ModelOptionAdminData, type ModelOptionAdminItem } from '~/utils/modelOption'

const { getModelOptionAdminData, deleteModelOption, reorderModelOptions } = useModelOptionAPI()
const { setFromAdminData } = useModelOptions()
const { sendToast } = useMyToast()

const loading = ref(true)
const adminData = ref<ModelOptionAdminData | null>(null)
const tabIndex = ref(0)
const editorOpen = ref(false)
const editingOption = ref<ModelOptionAdminItem | null>(null)
const deleteTarget = ref<ModelOptionAdminItem | null>(null)
const deleting = ref(false)
const reordering = ref(false)
const busy = computed(() => deleting.value || reordering.value)

const currentKind = computed(() => MODEL_OPTION_KINDS[tabIndex.value] ?? 'brand')
const currentLabel = computed(() => MODEL_OPTION_LABELS[currentKind.value])
const itemsOf = (kind: string) => adminData.value?.items.filter(item => item.kind === kind) ?? []
const currentItems = computed(() => itemsOf(currentKind.value))
const isFull = computed(() => currentItems.value.length >= MODEL_OPTION_MAX_COUNT)
const tabs = computed(() => MODEL_OPTION_KINDS.map(kind => ({
    label: MODEL_OPTION_LABELS[kind],
    count: adminData.value ? itemsOf(kind).length + adminData.value.reserved[kind].length : null,
})))

function reservedOf(position: 'first' | 'last') {
    return adminData.value?.reserved[currentKind.value].filter(option => option.position === position) ?? []
}

//後台清單更新時同步全站的下拉選單清單
watch(adminData, (data) => { if (data) setFromAdminData(data) })

async function load() {
    loading.value = true
    adminData.value = await getModelOptionAdminData()
    loading.value = false
}
onMounted(load)

function openEditor(option: ModelOptionAdminItem | null) {
    editingOption.value = option
    editorOpen.value = true
}

async function move(index: number, offset: -1 | 1) {
    const ids = moveItem(currentItems.value, index, offset).map(item => item.id)
    reordering.value = true
    const data = await reorderModelOptions(currentKind.value, ids)
    reordering.value = false
    if (data) adminData.value = data
}

async function confirmDelete() {
    const target = deleteTarget.value
    if (!target) return
    deleting.value = true
    const data = await deleteModelOption(target.id)
    deleting.value = false
    if (!data) return
    deleteTarget.value = null
    adminData.value = data
    sendToast({ title: `已刪除${currentLabel.value}「${target.name}」`, color: 'green', icon: 'i-heroicons-information-circle' })
}
</script>
