<template>
    <main>
        <h1 class="font-bold text-xl mb-4">我的收藏</h1>
        <!-- 全站清單與自己的收藏都在瀏覽器端載入，載完前顯示載入中，不要先出現「還沒有收藏」 -->
        <div v-if="!ready" class="py-16 text-center text-steel-300" role="status">載入中…</div>
        <div v-else-if="!myFavoriteModels.length" class="flex flex-col items-center gap-4 rounded-xl border border-dashed border-steel-600 py-16 text-center">
            <UIcon name="i-heroicons-heart" class="h-12 w-12 text-steel-500" />
            <div>
                <p class="text-primary-400">還沒有收藏任何模型</p>
                <p class="mt-1 text-sm text-primary-600">去逛逛其他模型創作，看到喜歡的就按下愛心收藏吧</p>
            </div>
            <NuxtLink
                to="/"
                class="rounded-sm bg-acent-500 px-5 py-2 text-sm font-bold text-white transition-colors hover:bg-acent-600"
            >
                前往探索模型
            </NuxtLink>
        </div>
        <template v-else>
            <ModelFilterPanel
                v-model:brand="selectedBrand"
                v-model:type="selectedType"
                v-model:scale="selectedScale"
                v-model:theme="selectedTheme"
                v-model:keyword="selectedKeyword"
                :brand-options="brandOptions"
                :type-options="typeOptions"
                :scale-options="scaleOptions"
                :theme-options="themeOptions"
                @reset="reSetFilter"
            />

            <p v-if="!filteredModels.length" class="text-primary-500">沒有符合篩選條件的收藏模型</p>
            <CardGrid v-else tag="section">
                <MyModelGalleryCard
                    v-for="model in filteredModels"
                    :key="model.id"
                    :model="model"
                />
            </CardGrid>
        </template>
    </main>
</template>

<script setup lang="ts">
import { useMyModelStore } from "~/store/useMyModelStore"

const { myFavoriteModels } = storeToRefs(useMyModelStore())
//我的收藏頁不在 SSR 載入全站清單：清單與自己收藏的模型 id 都在瀏覽器端載入（useFavorite 掛載時自動載入收藏）
const { modelListLoaded, ensureModelList } = useFetchMyModels()
const { myFavoritesReady } = useFavorite()
const ready = computed(() => modelListLoaded.value && myFavoritesReady.value)
onMounted(ensureModelList)

const {
    brandOptions,
    scaleOptions,
    typeOptions,
    themeOptions,
    selectedBrand,
    selectedScale,
    selectedType,
    selectedTheme,
    selectedKeyword,
    filteredModels,
    reSetFilter,
} = useModelFilter(myFavoriteModels, { optionsSource: 'models', query: {} })
</script>
