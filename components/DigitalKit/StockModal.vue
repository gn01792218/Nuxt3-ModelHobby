<template>
    <FormModal
        :model-value="!!kit"
        title="設定限量"
        :subtitle="kit?.title"
        icon="i-heroicons-archive-box"
        size="sm"
        description="限量是這盒套件總共能送出幾盒（站長手動送、所有活動、販售與模幣兌換合計），送完就不能再送，前台也不再宣傳買就送。留空代表不限量；收回的禮物、取消或逾期的訂單會還回名額。"
        :error="formError"
        :dirty="isDirty"
        :busy="submitting"
        @update:model-value="value => { if (!value) emit('close') }"
        @submit="submit"
    >
        <FormSection title="限量" :columns="1">
            <UInput v-model="form.stockLimit" type="number" inputmode="numeric" :min="1" :max="KIT_STOCK_LIMIT_MAX" placeholder="不限量" aria-label="限量總數" autofocus>
                <template #trailing><span class="text-xs text-steel-500 dark:text-steel-300">盒</span></template>
            </UInput>
            <p class="text-xs text-steel-600 dark:text-steel-300">
                目前已送出 {{ kit?.gifts.length ?? 0 }} 盒<template v-if="kit?.reserved">、待付款訂單保留 {{ kit.reserved }} 盒</template><template v-if="preview !== null">，存檔後剩 {{ preview }} 盒</template>
            </p>
            <p v-if="limitBelowGiven" class="text-xs font-bold text-ochre-700 dark:text-ochre-300" role="note">限量比已送出與保留的還少：已送出的禮物與已下的訂單不受影響，只是不能再送或再賣。</p>
        </FormSection>
    </FormModal>
</template>

<script setup lang="ts">
import useDigitalKitAPI from '~/composables/api/useDigitalKitAPI'
import type { AdminDigitalKit } from '~/types/digitalKit'
import { KIT_STOCK_LIMIT_MAX, getAdminKitUsed, getKitStockRemaining, parseKitStockLimit } from '~/utils/digitalKit'

// 站長：設定一盒套件的限量總數；kit 有值時開啟，存檔成功回傳最新的套件清單
const props = defineProps<{ kit: AdminDigitalKit | null }>()
const emit = defineEmits<{ close: [], saved: [kits: AdminDigitalKit[]] }>()

const { setKitStockLimit } = useDigitalKitAPI()
const form = ref<{ stockLimit: string | number }>({ stockLimit: '' })
const formError = ref('')
const { isDirty, markClean } = useFormDirty(() => form.value)

watch(() => props.kit, (kit) => {
    if (!kit) return
    form.value = { stockLimit: kit.stockLimit ?? '' }
    formError.value = ''
    markClean()
}, { immediate: true })

const given = computed(() => props.kit ? getAdminKitUsed(props.kit) : 0)
const parsed = computed(() => parseKitStockLimit(form.value.stockLimit))
const preview = computed(() => parsed.value.error === undefined ? getKitStockRemaining(parsed.value.data ?? null, given.value) : null)
const limitBelowGiven = computed(() => parsed.value.error === undefined && parsed.value.data !== null && parsed.value.data !== undefined && parsed.value.data < given.value)

const { submitting, submit } = useSubmitting(save)
async function save() {
    if (!props.kit) return
    if (parsed.value.error !== undefined) {
        formError.value = parsed.value.error
        return
    }
    formError.value = ''
    const result = await setKitStockLimit(props.kit.slug, parsed.value.data ?? null)
    if (!result) return
    markClean()
    emit('saved', result)
    emit('close')
}
</script>
