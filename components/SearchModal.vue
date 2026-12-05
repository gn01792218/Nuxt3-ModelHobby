<template>
    <UModal v-model="openSearchPanel">
        <UCard>
            <template #header>
                <div class="flex items-center justify-between">
                    <h3 class="text-base font-semibold leading-6 text-gray-900 dark:text-white">
                        搜尋結果
                    </h3>
                    <UButton color="gray" variant="ghost" icon="i-heroicons-x-mark-20-solid" class="-my-1"
                        @click="setOpenSearchPanel(false)"/>
                </div>
            </template>
            <section v-if="searchResult.length" class="grid gap-2 grid-cols-3">
               <!-- 只建立目前搜尋類型的卡片，避免另一種卡片在背後掛載、發出多餘請求 -->
               <template v-if="searchModelType === SearchModelType.MyModel">
                   <MyModelSmallCard v-for="model in searchResult" :key="model.id" :model="model" />
               </template>
               <template v-else>
                   <MyModelGalleryCard v-for="model in searchResult" :key="model.id" :model="model" />
               </template>
            </section>
            <section class="h-[200px] flex justify-center items-center" v-else>
                <p>沒有尋找到東西...</p>
            </section>
        </UCard>
    </UModal>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"
import { SearchModelType } from "~/types/model";

const { setOpenSearchPanel } = useMyModelStore()
const { searchModelType } = storeToRefs(useMyModelStore())
const { openSearchPanel, searchResult } = storeToRefs(useMyModelStore())
</script>