<template>
    <!-- 洞洞樂盤面：柑仔店戳戳樂紙盒（花邊外框、粉紅標籤、獎品表、每格印小圖案與編號的方格紙，表面一層亮面膠膜）；正式盤與站長試玩共用 -->
    <section class="poke-frame relative mx-auto w-full max-w-3xl rounded-xl p-2 shadow-xl sm:p-3" :aria-label="`洞洞樂：${title}`">
        <div class="poke-sheet relative overflow-hidden rounded-md p-2.5 sm:p-4">
            <!-- 站長上傳的海報：當作紙盒上方的橫幅 -->
            <div v-if="posterSrc" class="relative mb-3 aspect-[12/5] overflow-hidden rounded ring-2 ring-acent-700">
                <NuxtImg :src="posterSrc" :alt="`${title} 海報`" sizes="100vw md:768px" class="absolute inset-0 h-full w-full object-cover" />
            </div>

            <!-- 標題貼紙與頭獎爆炸貼紙 -->
            <header class="relative flex min-h-[4.5rem] items-center pr-20 sm:min-h-[6rem] sm:pr-28">
                <div class="poke-label -rotate-2 rounded-md border-[3px] border-acent-500 bg-acent-100 px-3 py-1.5 shadow-md sm:px-5 sm:py-2">
                    <h2 class="poke-title text-2xl font-black tracking-widest text-acent-700 sm:text-4xl">{{ title }}</h2>
                    <p class="text-xs font-bold tracking-[0.2em] text-acent-800 sm:text-sm">一洞一次・好禮等你拿</p>
                </div>
                <div v-if="topPrize" class="poke-burst absolute right-0 top-1/2 grid h-[4.5rem] w-[4.5rem] place-items-center text-center sm:h-24 sm:w-24" :class="{ 'opacity-60 grayscale': !topPrize.remaining }">
                    <span class="px-2 leading-tight text-ochre-50">
                        <span class="block text-xs font-bold sm:text-sm">{{ topPrize.tier }}</span>
                        <span class="block text-xs font-black sm:text-sm">{{ topPrize.remaining ? '還在！' : '已抽出' }}</span>
                    </span>
                </div>
            </header>

            <p v-if="description" class="mx-auto mt-2 max-w-[40em] whitespace-pre-line text-center text-sm font-medium text-earth-900">{{ description }}</p>

            <!-- 獎品表：剩餘數量依已戳開的洞計算；大獎、開盤後加碼的另外標示，最後一洞獎放在最下面 -->
            <div class="mt-3 rounded border-2 border-dashed border-acent-400 bg-white/80 p-2.5 sm:p-3">
                <h3 class="mb-2 text-center text-sm font-black tracking-[0.3em] text-acent-700">★ 獎品表 ★</h3>
                <ul class="grid gap-1.5 sm:grid-cols-2">
                    <li v-for="prize in regularPrizes" :key="prize.id" class="flex items-center gap-2 rounded bg-ochre-50 px-2 py-1.5" :class="{ 'opacity-60': !prize.remaining }">
                        <span class="shrink-0 rounded-sm bg-acent-700 px-1.5 py-0.5 text-xs font-bold text-ochre-50">{{ prize.tier }}</span>
                        <span class="min-w-0 flex-1">
                            <span class="flex items-center gap-1">
                                <span v-if="prize.isGrand" class="shrink-0 rounded-sm bg-ochre-300 px-1 text-xs font-black text-ochre-950">大獎</span>
                                <span v-if="prize.isBoost" class="poke-boost shrink-0 rounded-sm bg-acent-600 px-1 text-xs font-black text-white">加碼！</span>
                                <TruncateText :text="prize.name" class="min-w-0 text-sm font-bold text-earth-900" :class="{ 'line-through': !prize.remaining }" />
                            </span>
                            <span v-if="prize.type === 'physical' && prize.redeemBy" class="block text-xs text-earth-700">兌換期限 {{ formatPokeRedeemDate(prize.redeemBy) }}</span>
                        </span>
                        <span class="shrink-0 text-xs font-bold" :class="prize.remaining ? 'text-olive-800' : 'text-earth-700'">
                            {{ prize.remaining ? `剩 ${prize.remaining}／${prize.quantity}` : '已抽完' }}
                        </span>
                    </li>
                </ul>
                <p v-if="lastPrize" class="mt-1.5 flex items-center gap-2 rounded bg-main-50 px-2 py-1.5 text-sm text-main-950 ring-1 ring-main-300" :class="{ 'opacity-60': !lastPrize.remaining }">
                    <UIcon name="i-heroicons-flag-solid" class="h-4 w-4 shrink-0 text-acent-700" aria-hidden="true" />
                    <span class="min-w-0 flex-1">
                        <span class="font-black text-acent-800">{{ lastPrize.tier }}</span>：戳開最後一洞的人再送<span class="font-bold" :class="{ 'line-through': !lastPrize.remaining }">「{{ lastPrize.name }}」</span>
                        <span v-if="lastPrize.type === 'physical' && lastPrize.redeemBy" class="block text-xs text-main-800">兌換期限 {{ formatPokeRedeemDate(lastPrize.redeemBy) }}</span>
                    </span>
                    <span class="shrink-0 text-xs font-bold" :class="lastPrize.remaining ? 'text-olive-800' : 'text-earth-700'">{{ lastPrize.remaining ? '還在' : '已送出' }}</span>
                </p>
            </div>

            <!-- 最近開出的獎：跑馬燈（不顯示是誰戳的） -->
            <div v-if="recentText" class="mt-2 flex items-center gap-2 rounded bg-acent-700 px-2.5 py-1.5 text-sm font-bold text-acent-50">
                <UIcon name="i-heroicons-megaphone-solid" class="h-4 w-4 shrink-0 text-ochre-200" aria-hidden="true" />
                <span class="shrink-0 text-ochre-200">{{ boostText ? '加碼＆開出' : '最近開出' }}</span>
                <span class="sr-only">：{{ recentText }}</span>
                <MarqueeText :text="recentText" class="flex-1" />
            </div>

            <!-- 格子 -->
            <div class="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-bold text-earth-900 sm:text-sm">
                <span>剩 {{ holeCount - opened.length }} 洞／共 {{ holeCount }} 洞</span>
                <span class="flex items-center gap-2">
                    <span v-if="status === 'closed'" class="rounded bg-earth-800 px-2 py-0.5 text-ochre-50">這一盤已經結束</span>
                    <span v-else-if="hint" class="text-acent-700">{{ hint }}</span>
                    <slot name="toolbar" />
                </span>
            </div>
            <div class="poke-film relative mt-1.5 rounded-sm">
                <ol class="poke-grid grid" :style="gridStyle">
                    <li v-for="position in holeCount" :key="position - 1" class="poke-cell relative" :class="CELL_TONES[(position - 1) % CELL_TONES.length]">
                        <button
                            v-if="!openedMap.has(position - 1)"
                            type="button"
                            class="poke-paper group relative grid aspect-[1/1] w-full place-items-center focus-visible:z-10 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-earth-950"
                            :class="{ 'poke-shake': pokingPosition === position - 1, 'cursor-not-allowed': !interactive }"
                            :aria-label="`第 ${position} 洞，還沒戳開`"
                            :aria-disabled="!interactive"
                            :disabled="pokingPosition !== null"
                            @click="interactive && emit('poke', position - 1)"
                        >
                            <PokeMotif :kind="motifOf(position - 1)" class="h-[56%] w-[56%] translate-x-[7%] translate-y-[9%] transition-transform group-hover:scale-110 motion-reduce:transition-none" />
                            <span class="absolute left-0.5 top-0.5 rounded-sm bg-white/90 px-1 text-xs font-bold leading-tight text-earth-900" aria-hidden="true">{{ position }}</span>
                        </button>
                        <div
                            v-else
                            class="poke-opened relative grid aspect-[1/1] w-full place-items-center"
                            :class="{ 'poke-burst-in': justOpened === position - 1 }"
                            role="img"
                            :aria-label="`第 ${position} 洞：${slipLabel(openedMap.get(position - 1) ?? null)}`"
                        >
                            <span class="poke-torn-edge absolute inset-[7%]" aria-hidden="true" />
                            <span class="poke-torn absolute inset-[13%]" aria-hidden="true" />
                            <span
                                class="poke-slip relative rounded-sm px-1 text-xs font-black leading-tight shadow"
                                :class="openedMap.get(position - 1) === null ? 'bg-earth-100 text-earth-800' : 'bg-ochre-200 text-acent-800'"
                                aria-hidden="true"
                            >{{ slipShort(openedMap.get(position - 1) ?? null) }}</span>
                            <span class="absolute left-0.5 top-0.5 rounded-sm bg-white/80 px-1 text-xs font-bold leading-tight text-earth-700" aria-hidden="true">{{ position }}</span>
                        </div>
                    </li>
                </ol>
            </div>
        </div>
    </section>
</template>

<script setup lang="ts">
import type { PokeBoardStatus, PokeOpenedHole, PublicPokePrize } from '~/types/pokeGame'
import { formatPokeRedeemDate, getPokeGridColumns, POKE_MISS_LABEL, POKE_MOTIF_COUNT } from '~/utils/pokeGame'

const props = defineProps<{
    title: string
    description?: string
    posterSrc?: string
    prizes: PublicPokePrize[]
    holeCount: number
    opened: PokeOpenedHole[]
    recentWins?: number[] //最近開出的獎項 id（新的在前），顯示在跑馬燈
    status: PokeBoardStatus
    interactive: boolean //能不能戳（未登入、沒次數時仍可點，由父層決定點了要提示什麼）
    hint?: string | null //格子上方的一行提示（剩幾次、不能戳的原因）
    pokingPosition?: number | null //正在送出的洞（搖晃中）
    justOpened?: number | null //剛戳開的洞（播放撕開動畫）
}>()
const emit = defineEmits<{ poke: [position: number] }>()

// 每格的底色：彩虹色輪流（粉紅、黃、綠、藍、橘、藍綠），像柑仔店紙盒的印刷
const CELL_TONES = ['tone-pink', 'tone-yellow', 'tone-green', 'tone-blue', 'tone-orange', 'tone-teal']

const openedMap = computed(() => new Map(props.opened.map(hole => [hole.position, hole.prizeId])))
const prizeById = computed(() => new Map(props.prizes.map(prize => [prize.id, prize])))
const regularPrizes = computed(() => props.prizes.filter(prize => !prize.isLastHole))
const lastPrize = computed(() => props.prizes.find(prize => prize.isLastHole) ?? null)
//爆炸貼紙：第一個大獎，沒勾大獎時用第一個獎項
const topPrize = computed(() => regularPrizes.value.find(prize => prize.isGrand) ?? regularPrizes.value[0] ?? null)
const gridStyle = computed(() => ({
    '--poke-cols': String(getPokeGridColumns(props.holeCount, false)),
    '--poke-cols-narrow': String(getPokeGridColumns(props.holeCount, true)),
}))
//跑馬燈：還沒被戳完的加碼獎排最前面，接著是最近開出的獎
const boostText = computed(() => regularPrizes.value
    .filter(prize => prize.isBoost && prize.remaining > 0)
    .map(prize => `站長加碼！${prize.tier} ${prize.name} ×${prize.remaining}`)
    .join('　・　'))
const recentText = computed(() => [boostText.value, ...(props.recentWins ?? [])
    .map(id => prizeById.value.get(id))
    .filter((prize): prize is PublicPokePrize => !!prize)
    .map(prize => `${prize.tier} ${prize.name}`)]
    .filter(Boolean)
    .join('　・　'))

// 每格印的圖案依位置決定（錯開相鄰格的圖案），SSR 與瀏覽器端一致
function motifOf(position: number): number {
    return (position * 5 + Math.floor(position / 3)) % POKE_MOTIF_COUNT
}
function slipLabel(prizeId: number | null): string {
    if (prizeId === null) return POKE_MISS_LABEL
    const prize = prizeById.value.get(prizeId)
    return prize ? `${prize.tier} ${prize.name}` : '獎品'
}
// 洞裡的小籤：獎項名稱取前兩個字（例如「頭獎」「二獎」），銘謝惠顧寫「謝」
function slipShort(prizeId: number | null): string {
    if (prizeId === null) return '謝'
    return Array.from(prizeById.value.get(prizeId)?.tier ?? '獎').slice(0, 2).join('')
}
</script>

<style scoped>
/* 外框：紙盒邊緣的花邊印刷（藍底、桃紅與黃色斜紋） */
.poke-frame {
    background:
        repeating-linear-gradient(45deg, transparent 0 10px, rgb(255 255 255 / 0.12) 10px 12px),
        repeating-linear-gradient(-45deg, theme('colors.main.700') 0 8px, theme('colors.acent.600') 8px 12px, theme('colors.main.700') 12px 20px, theme('colors.ochre.300') 20px 24px);
    box-shadow: inset 0 0 0 2px theme('colors.main.900'), 0 12px 24px rgb(0 0 0 / 0.35);
}
/* 紙面：米黃色加細點網（印刷感） */
.poke-sheet {
    background-color: theme('colors.ochre.50');
    background-image: radial-gradient(theme('colors.ochre.200') 1px, transparent 1.3px);
    background-size: 9px 9px;
    box-shadow: inset 0 0 0 2px theme('colors.main.900');
}
.poke-title {
    -webkit-text-stroke: 1.5px theme('colors.ochre.50');
    paint-order: stroke fill;
    text-shadow: 2px 2px 0 theme('colors.acent.900');
}
.poke-label {
    background-image: repeating-linear-gradient(90deg, transparent 0 14px, rgb(255 255 255 / 0.45) 14px 16px);
}
/* 頭獎爆炸貼紙 */
.poke-burst {
    background: theme('colors.acent.600');
    clip-path: polygon(50% 0%, 61% 12%, 75% 6%, 78% 21%, 93% 25%, 88% 39%, 100% 50%, 88% 61%, 93% 75%, 78% 79%, 75% 94%, 61% 88%, 50% 100%, 39% 88%, 25% 94%, 22% 79%, 7% 75%, 12% 61%, 0% 50%, 12% 39%, 7% 25%, 22% 21%, 25% 6%, 39% 12%);
    transform: translateY(-50%) rotate(8deg);
}

/* 方格紙：白色格線（格子之間留 2px 讓底色透出）；欄數依洞數與螢幕寬度 */
.poke-grid {
    gap: 2px;
    padding: 2px;
    background: white;
    box-shadow: 0 0 0 2px theme('colors.main.900');
    grid-template-columns: repeat(var(--poke-cols-narrow), minmax(0, 1fr));
}
@media (min-width: 640px) {
    .poke-grid {
        grid-template-columns: repeat(var(--poke-cols), minmax(0, 1fr));
    }
}
/* 格子的彩虹印刷底：中心亮、邊緣深，加淡淡的放射線 */
.tone-pink { --tone-light: theme('colors.acent.100'); --tone-dark: theme('colors.acent.400'); }
.tone-yellow { --tone-light: theme('colors.ochre.100'); --tone-dark: theme('colors.ochre.300'); }
.tone-green { --tone-light: theme('colors.olive.100'); --tone-dark: theme('colors.olive.400'); }
.tone-blue { --tone-light: theme('colors.main.100'); --tone-dark: theme('colors.main.400'); }
.tone-orange { --tone-light: theme('colors.ochre.200'); --tone-dark: theme('colors.acent.400'); }
.tone-teal { --tone-light: theme('colors.olive.100'); --tone-dark: theme('colors.main.300'); }
.poke-paper,
.poke-opened {
    background:
        repeating-conic-gradient(from 0deg at 50% 50%, rgb(255 255 255 / 0.22) 0deg 8deg, transparent 8deg 22deg),
        radial-gradient(circle at 50% 45%, var(--tone-light) 0 30%, var(--tone-dark) 100%);
}
/* 格線交叉處的小菱形亮點 */
.poke-cell::after {
    content: '';
    position: absolute;
    right: -5px;
    bottom: -5px;
    z-index: 2;
    width: 8px;
    height: 8px;
    background: radial-gradient(circle, theme('colors.ochre.300') 0 35%, white 40%);
    transform: rotate(45deg);
    pointer-events: none;
}
/* 亮面膠膜：整張格子上一道斜向反光 */
.poke-film::after {
    content: '';
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
    background: linear-gradient(115deg, rgb(255 255 255 / 0.08) 0%, transparent 28%, rgb(255 255 255 / 0.3) 36%, transparent 44%, transparent 70%, rgb(255 255 255 / 0.14) 76%, transparent 82%);
}
.poke-paper:not([aria-disabled='true']):hover {
    filter: brightness(1.08) saturate(1.1);
}
.poke-paper:not([aria-disabled='true']):active {
    transform: scale(0.95);
}
/* 戳開的格子：紙被撕破，露出底下瓦楞紙格子與捲起的小籤 */
.poke-opened {
    filter: saturate(0.55) brightness(0.92);
}
.poke-torn-edge,
.poke-torn {
    clip-path: polygon(50% 0%, 60% 10%, 74% 3%, 78% 18%, 96% 20%, 90% 36%, 100% 50%, 88% 60%, 97% 78%, 79% 80%, 74% 97%, 60% 88%, 48% 100%, 38% 87%, 22% 96%, 20% 79%, 3% 76%, 11% 60%, 0% 48%, 12% 37%, 4% 20%, 22% 19%, 27% 3%, 39% 12%);
}
.poke-torn-edge {
    background: theme('colors.ochre.50');
}
.poke-torn {
    background:
        repeating-linear-gradient(90deg, rgb(0 0 0 / 0.25) 0 2px, transparent 2px 5px),
        theme('colors.earth.800');
    box-shadow: inset 0 4px 8px rgb(0 0 0 / 0.7);
}
.poke-slip {
    transform: rotate(-8deg);
}
/* 送出中：搖一搖 */
.poke-shake {
    animation: poke-shake 0.35s ease-in-out infinite;
}
@keyframes poke-shake {
    0%, 100% { transform: rotate(0deg); }
    25% { transform: rotate(-6deg) scale(0.96); }
    75% { transform: rotate(6deg) scale(0.96); }
}
/* 剛戳開：破洞撐開、小籤彈出、光圈擴散 */
.poke-burst-in .poke-torn,
.poke-burst-in .poke-torn-edge {
    animation: poke-tear 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.poke-burst-in .poke-slip {
    animation: poke-slip 0.5s 0.15s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.poke-burst-in::before {
    content: '';
    position: absolute;
    inset: -8%;
    z-index: 4;
    border: 4px dashed theme('colors.ochre.300');
    border-radius: 9999px;
    animation: poke-ring 0.55s ease-out forwards;
    pointer-events: none;
}
@keyframes poke-tear {
    from { transform: scale(0.2) rotate(-20deg); }
    to { transform: scale(1) rotate(0deg); }
}
@keyframes poke-slip {
    from { transform: rotate(-8deg) scale(0); }
    to { transform: rotate(-8deg) scale(1); }
}
@keyframes poke-ring {
    from { opacity: 1; transform: scale(0.7) rotate(0deg); }
    to { opacity: 0; transform: scale(1.5) rotate(45deg); }
}
/* 加碼標籤：一下一下跳動 */
.poke-boost {
    animation: poke-boost 1.6s ease-in-out infinite;
}
@keyframes poke-boost {
    0%, 70%, 100% { transform: none; }
    80% { transform: scale(1.15) rotate(-6deg); }
    90% { transform: scale(1.15) rotate(6deg); }
}
@media (prefers-reduced-motion: reduce) {
    .poke-boost { animation: none; }
    .poke-shake, .poke-burst-in .poke-torn, .poke-burst-in .poke-torn-edge, .poke-burst-in .poke-slip { animation: none; }
    .poke-burst-in::before { display: none; }
    .poke-paper:not([aria-disabled='true']):active { transform: none; }
}
</style>
