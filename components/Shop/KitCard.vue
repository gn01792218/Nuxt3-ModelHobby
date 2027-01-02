<template>
    <NuxtLink :to="getShopKitPath(kit.slug)" class="block h-full transition-transform duration-150 hover:-translate-y-1">
        <ShowcaseCard class="relative">
            <div class="relative w-full overflow-hidden bg-olive-950">
                <DigitalKitBoxArt :slug="kit.slug" :title="kit.title" class="block w-full" />
                <div class="absolute top-2 left-2 flex flex-col items-start gap-1">
                    <span class="rounded-sm bg-main-700/95 px-2 py-0.5 text-xs font-bold text-main-50">數位套件</span>
                </div>
                <span v-if="kit.soldOut" class="absolute top-2 right-2 rounded-sm bg-steel-700/90 px-2 py-0.5 text-xs font-bold text-steel-50">已售完</span>
            </div>
            <div class="flex flex-1 flex-col p-2 sm:p-3">
                <TruncateText class="text-sm sm:text-base font-black tracking-wide text-olive-50" :text="kit.title" />
                <DigitalKitDifficulty :value="kit.difficulty" class="mt-1" />
                <p class="mt-1 text-xs text-olive-200">{{ kit.partCount }} 個零件<template v-if="kit.movableParts.length">・{{ kit.movableParts.length }} 處可動</template></p>
                <div class="mt-auto pt-2">
                    <ShopKitPrice :kit="kit" class="flex" />
                    <span class="block text-xs text-olive-300">{{ kit.price !== null ? '線上組裝，付款後派發到帳號' : '線上組裝，用模幣兌換' }}</span>
                </div>
            </div>
        </ShowcaseCard>
    </NuxtLink>
</template>

<script setup lang="ts">
import type { ShopKit } from "~/types/digitalKit"
import { getShopKitPath } from "~/utils/kitShop"

// 商店「數位套件」分頁的商品卡片：封繪、名稱、難度、零件數、售價與模幣兌換價，點了到套件商品頁
defineProps<{ kit: ShopKit }>()
</script>
