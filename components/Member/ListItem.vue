<template>
    <!-- 會員管理的一列：點整列看詳細，勾選框用來批次發券 -->
    <div
        class="flex cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 transition-colors duration-150 hover:bg-steel-800/60 motion-reduce:transition-none"
        :class="selected ? 'bg-main-950/50 ring-main-500/60' : 'ring-steel-600/40'"
        @click="onRowClick"
    >
        <UCheckbox :model-value="selected" class="mt-2" :disabled="!member.emailVerified" :aria-label="member.emailVerified ? `勾選 ${displayName}` : `${displayName}（Email 未驗證，不能發券）`" @update:model-value="emit('toggle')" />
        <span class="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-acent-600 to-acent-800 text-sm font-bold text-main-50" aria-hidden="true">{{ initial }}</span>
        <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-x-2">
                <button type="button" class="min-w-0 rounded text-left font-bold hover:text-acent-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acent-300" @click="emit('open')">
                    <TruncateText :text="displayName" :touch-lines="1" />
                </button>
                <span v-if="member.nickname && member.accountName" class="text-xs text-steel-300">（{{ member.accountName }}）</span>
                <span v-if="!member.emailVerified" class="rounded bg-steel-700 px-1.5 py-0.5 text-xs text-steel-100">Email 未驗證</span>
            </div>
            <TruncateText :text="member.email" :touch-lines="1" class="text-sm text-steel-300" />
            <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3 lg:grid-cols-4">
                <div v-for="stat in stats" :key="stat.label" class="flex gap-1">
                    <dt class="shrink-0 text-steel-300">{{ stat.label }}</dt>
                    <dd class="tabular-nums" :class="stat.strong ? 'font-bold text-ochre-300' : 'text-steel-100'">{{ stat.value }}</dd>
                </div>
            </dl>
        </div>
    </div>
</template>

<script setup lang="ts">
import type { AdminMember } from '~/types/member'
import { formatNtd } from '~/utils/coupon'
import { isInteractiveClick } from '~/utils/isInteractiveClick'
import { formatMemberDate, getMemberDisplayName } from '~/utils/member'

const props = defineProps<{ member: AdminMember, selected: boolean }>()
const emit = defineEmits<{ toggle: [], open: [] }>()

const displayName = computed(() => getMemberDisplayName(props.member.nickname, props.member.accountName, '（未設定名稱）'))
const initial = computed(() => Array.from(getMemberDisplayName(props.member.nickname, props.member.accountName, props.member.email))[0]?.toUpperCase() || '會')
const stats = computed(() => [
    { label: '加入', value: formatMemberDate(props.member.createdAt) },
    { label: '最後登入', value: formatMemberDate(props.member.lastSignInAt) },
    { label: '成交', value: props.member.paidOrderCount ? `${props.member.paidOrderCount} 筆・${formatNtd(props.member.paidTotal)}` : '–', strong: props.member.paidOrderCount > 0 },
    { label: '最近下單', value: formatMemberDate(props.member.lastOrderAt) },
    { label: '專屬券', value: `${props.member.couponHeld} 張` },
    { label: '用券', value: `${props.member.couponUsed} 次` },
    { label: '收藏', value: String(props.member.favoriteCount) },
])

//點卡片空白處開詳細；點勾選框、按鈕或正在選取文字時不觸發
function onRowClick(event: MouseEvent) {
    if (isInteractiveClick(event)) return
    emit('open')
}
</script>
