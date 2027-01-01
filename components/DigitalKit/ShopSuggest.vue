<template>
    <!-- 引導去商店買其他數位套件：沒有可推薦的套件（沒上架、都售完或都被排除）就不顯示 -->
    <NuxtLink
        v-if="variant === 'link' && picked.total"
        :to="SHOP_DIGITAL_TAB_ROUTE"
        class="inline-flex items-center justify-center gap-1 text-sm underline"
        :class="colors.link"
    >
        <UIcon name="i-heroicons-shopping-bag" class="h-4 w-4 shrink-0" aria-hidden="true" />{{ title }}
    </NuxtLink>
    <section v-else-if="variant !== 'link' && picked.kits.length" :aria-labelledby="headingId" class="space-y-3">
        <div class="flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
            <div>
                <h2 :id="headingId" class="flex items-center gap-1.5 font-bold" :class="[colors.heading, variant === 'cards' ? 'text-lg' : 'text-sm']">
                    <UIcon name="i-heroicons-shopping-bag" class="h-5 w-5 shrink-0" :class="colors.icon" aria-hidden="true" />{{ title }}
                </h2>
                <p v-if="description" class="mt-0.5 text-sm" :class="colors.muted">{{ description }}</p>
            </div>
            <NuxtLink v-if="variant === 'cards'" :to="SHOP_DIGITAL_TAB_ROUTE" class="inline-flex items-center gap-0.5 text-sm font-bold" :class="colors.link">
                看全部 {{ picked.total }} 款<UIcon name="i-heroicons-chevron-right-20-solid" class="h-5 w-5" aria-hidden="true" />
            </NuxtLink>
        </div>

        <CardGrid v-if="variant === 'cards'" tag="ul">
            <li v-for="kit in picked.kits" :key="kit.slug"><ShopKitCard :kit="kit" /></li>
        </CardGrid>
        <template v-else>
            <ul class="space-y-2">
                <li v-for="kit in picked.kits" :key="kit.slug">
                    <NuxtLink :to="getShopKitPath(kit.slug)" class="flex items-center gap-3 rounded-lg p-1.5 pr-3 ring-1 transition-colors motion-reduce:transition-none" :class="colors.row">
                        <DigitalKitBoxArt :slug="kit.slug" :title="kit.title" decorative class="w-16 shrink-0 rounded" />
                        <span class="min-w-0 flex-1">
                            <TruncateText :text="kit.title" class="text-sm font-bold" :class="colors.heading" :touch-lines="1" />
                            <DigitalKitDifficulty :value="kit.difficulty" :tone="tone" class="mt-0.5" />
                            <ShopPrice :price="kit.price" class="block !text-sm" :class="colors.price" />
                        </span>
                        <UIcon name="i-heroicons-chevron-right" class="h-5 w-5 shrink-0" :class="colors.muted" aria-hidden="true" />
                    </NuxtLink>
                </li>
            </ul>
            <NuxtLink :to="SHOP_DIGITAL_TAB_ROUTE" class="inline-flex items-center gap-0.5 text-sm font-bold" :class="colors.link">
                看全部 {{ picked.total }} 款數位套件<UIcon name="i-heroicons-chevron-right-20-solid" class="h-5 w-5" aria-hidden="true" />
            </NuxtLink>
        </template>
    </section>
</template>

<script setup lang="ts">
import useKitShopAPI from '~/composables/api/useKitShopAPI'
import { SHOP_DIGITAL_TAB_ROUTE, getShopKitPath, pickShopKitSuggestions } from '~/utils/kitShop'

// 推薦商店上架中的數位套件（節慶禮領取頁、工作台完成後與拍照預覽、我的禮物、節慶禮橫幅）：
// cards 用商店卡片、compact 是窄欄用的小列表、link 只有一行連結；exclude 排除剛領到或正在玩的那盒，prefer 排前面
// tone 依底色選：dark 用在固定深色的頁面，adaptive 用在跟著淺色/深色模式的彈窗
const props = withDefaults(defineProps<{
    variant?: 'cards' | 'compact' | 'link'
    title: string
    description?: string
    exclude?: string[]
    prefer?: string[]
    limit?: number
    tone?: 'dark' | 'adaptive'
}>(), {
    variant: 'cards',
    description: '',
    exclude: () => [],
    prefer: () => [],
    limit: 4,
    tone: 'dark',
})

const TONES = {
    dark: {
        heading: 'text-steel-50',
        muted: 'text-steel-300',
        icon: 'text-ochre-300',
        link: 'text-main-300 hover:text-main-200',
        row: 'bg-white/5 ring-white/10 hover:bg-white/10',
        price: '',
    },
    adaptive: {
        heading: 'text-steel-900 dark:text-steel-50',
        muted: 'text-steel-600 dark:text-steel-300',
        icon: 'text-ochre-600 dark:text-ochre-300',
        link: 'text-main-700 hover:text-main-800 dark:text-main-300 dark:hover:text-main-200',
        row: 'bg-steel-50 ring-steel-200 hover:bg-steel-100 dark:bg-white/5 dark:ring-white/10 dark:hover:bg-white/10',
        price: '!text-acent-700 dark:!text-acent-300',
    },
}
const colors = computed(() => TONES[props.tone])

const headingId = useId()
//跟商店列表共用同一個請求與快取，不 await、不擋頁面
const { data: shopKits } = useKitShopAPI().useShopKits()
const picked = computed(() => pickShopKitSuggestions(shopKits.value ?? [], { exclude: props.exclude, prefer: props.prefer, limit: props.limit }))
</script>
