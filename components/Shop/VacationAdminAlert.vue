<template>
    <div>
        <!-- 休假中或已排定休假時常駐提示，快結束或已過預計恢復日時另外提醒，避免忘記恢復營業 -->
        <UAlert v-if="notes.length" v-bind="$attrs" color="ochre" variant="subtle" icon="i-heroicons-moon" :title="notes.map(note => note.text).join('；')">
            <template #description>
                <span v-for="note in notes.filter(item => item.reminder)" :key="note.reminder" class="block font-bold">{{ note.reminder }}</span>
                前台商品可瀏覽、加入購物車，但不能結帳。<button type="button" class="underline" @click="showModal = true">修改休假設定</button>
            </template>
        </UAlert>
        <ShopVacationModal v-model="showModal" />
    </div>
</template>

<script setup lang="ts">
// 站長後台的休假提示（賣場管理、訂單管理頁上方）：每次進頁面重讀設定；休假設定彈窗也放在這裡，其他地方用 useAdminVacation 的 showModal 打開
// 外層傳的 class（例如間距）套在提示上，沒有休假時不留空白
defineOptions({ inheritAttrs: false })
const { notes, showModal, load } = useAdminVacation()
onMounted(load)
</script>
