// opencc-js 的子路徑（只載入需要的字典）沒有附型別，@types/opencc-js 只描述整包入口
declare module 'opencc-js/core' {
    type DictLike = string | string[][]
    export function ConverterFactory(...dictGroups: DictLike[][]): (text: string) => string
}

declare module 'opencc-js/from/hk' {
    const dictGroup: (string | string[][])[]
    export default dictGroup
}

declare module 'opencc-js/to/cn' {
    const dictGroup: (string | string[][])[]
    export default dictGroup
}
