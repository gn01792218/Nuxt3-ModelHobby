export interface ToastAction {
    label: string,
    click: () => void
}

export interface ToastOptions{
    //固定 id 時同一則通知不會重複疊加
    id?:string,
    title:string,
    description?:string,
    icon?:string,
    color?:string,
    timeout?:number,
    actions?:ToastAction[]
}
