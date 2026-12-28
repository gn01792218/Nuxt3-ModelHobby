// 加購元件的文字顏色：頁面固定深色底（page），彈窗跟著淺色/深色模式（modal）
export type AddOnTone = 'page' | 'modal'

const TONES = {
    page: { title: 'text-steel-50', muted: 'text-steel-300', price: 'text-acent-300', alert: 'text-ochre-300', card: 'bg-steel-900/60 ring-steel-500/30', track: 'bg-steel-700', bar: 'bg-acent-500' },
    modal: {
        title: 'text-steel-800 dark:text-steel-50',
        muted: 'text-steel-600 dark:text-steel-300',
        price: 'text-acent-700 dark:text-acent-300',
        alert: 'text-ochre-700 dark:text-ochre-300',
        card: 'bg-steel-50 ring-steel-200 dark:bg-steel-900 dark:ring-steel-700',
        track: 'bg-steel-200 dark:bg-steel-700',
        bar: 'bg-acent-600 dark:bg-acent-500',
    },
} as const

export function getAddOnTone(tone: AddOnTone) {
    return TONES[tone]
}
