<template>
    <!-- 輸入只送模幣的優惠碼領取模幣（優惠券與模幣頁的模幣區）：格式不符先在前端擋下，送出由頁面呼叫領取，成功後頁面清空輸入 -->
    <form class="flex flex-wrap items-end gap-2" @submit.prevent="submit">
        <MyFormGroup label="有模幣優惠碼？輸入後領取" class="min-w-[12rem] flex-1">
            <MyInput v-model="code" :maxlength="20" autocomplete="off" placeholder="例如 COIN2027" :disabled="busy" />
        </MyFormGroup>
        <UButton type="submit" color="primary" icon="i-heroicons-gift" label="領取模幣" :loading="busy" />
        <p v-if="error" class="basis-full text-sm font-bold text-acent-300" role="alert">{{ error }}</p>
    </form>
</template>

<script setup lang="ts">
import { normalizeCouponCode } from '~/utils/coupon'

defineProps<{ busy?: boolean }>()
const emit = defineEmits<{ redeem: [code: string] }>()
const code = defineModel<string>({ default: '' })
const error = ref('')

watch(code, () => { error.value = '' })

function submit() {
    if (!code.value.trim()) {
        error.value = '請輸入優惠碼'
        return
    }
    const normalized = normalizeCouponCode(code.value)
    if (!normalized) {
        error.value = '優惠碼是 6～20 碼英文、數字或連字號'
        return
    }
    emit('redeem', normalized)
}
</script>
