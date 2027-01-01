import type {
  AdminPokeBoard, AdminPokeWin, MyPokeStatus, MyPokeWin, PokeBoardInput, PokeChanceGrantInput, PokeChanceGrantResult, PokeChoices, PokeNavStatus, PokePageData,
  PokePrizeInput, PokeResult, PokeSettingsInput,
} from "~/types/pokeGame";
import type { SiteSettings } from "~/utils/siteSetting";
import useApiBase from "./useApiBase";

// 洞洞樂的 API（規則見 docs/poke-game.md）
export default () => {
  const { fetchApiBase, useFetchApi } = useApiBase()

  //公開：洞洞樂頁的盤面（SSR、不擋換頁；功能沒開放時 board 為 null，頁面回 404）
  function usePokePage() {
    return useFetchApi<PokePageData>(`/api/poke`, "get", undefined, { key: 'poke-page', lazy: true, silentError: true })
  }
  //重新讀盤面（戳洞被搶先、回到分頁時），背景讀取
  async function getPokePage() {
    return await fetchApiBase(`/api/poke`, "get", undefined, undefined, { silentError: true }) as PokePageData | null
  }
  //主選單紅點：開放中的盤快戳完了而且大獎還在（公開、走 CDN 快取），背景讀取
  async function getPokeNavStatus() {
    return await fetchApiBase(`/api/poke/status`, "get", undefined, undefined, { silentError: true }) as PokeNavStatus | null
  }
  //會員：剩餘次數、這一盤戳了幾洞
  async function getMyPokeStatus(boardId: number | null) {
    return await fetchApiBase(`/api/me/poke${boardId ? `?boardId=${boardId}` : ''}`, "get", undefined, undefined, { silentError: true }) as MyPokeStatus | null
  }
  //會員：戳洞；失敗時把 HTTP 狀態交給呼叫端（409 代表洞被搶先或次數不夠，要重讀盤面）
  async function pokeHole(position: number, onError?: (statusCode: number | undefined) => void) {
    return await fetchApiBase(`/api/me/poke/holes`, "post", { position }, undefined, { onError }) as PokeResult | null
  }
  async function getMyPokeWins() {
    return await fetchApiBase(`/api/me/poke/wins`, "get", undefined, undefined, { silentError: true }) as MyPokeWin[] | null
  }

  //owner：洞洞樂管理
  async function savePokeSettings(input: PokeSettingsInput) {
    return await fetchApiBase(`/api/admin/poke/settings`, "put", input) as SiteSettings | null
  }
  async function getAdminPokeBoards() {
    return await fetchApiBase(`/api/admin/poke/boards`, "get") as AdminPokeBoard[] | null
  }
  async function getPokeChoices() {
    return await fetchApiBase(`/api/admin/poke/choices`, "get") as PokeChoices | null
  }
  async function createPokeBoard(input: PokeBoardInput) {
    return await fetchApiBase(`/api/admin/poke/boards`, "post", input) as AdminPokeBoard[] | null
  }
  //開盤後只會送出能改的欄位（server 依盤面狀態決定檢查哪些）
  async function updatePokeBoard(id: number, input: Partial<PokeBoardInput>) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}`, "put", input) as AdminPokeBoard[] | null
  }
  async function deletePokeBoard(id: number) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}`, "delete") as AdminPokeBoard[] | null
  }
  async function openPokeBoard(id: number) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}/open`, "post") as AdminPokeBoard[] | null
  }
  //開盤後加碼一個獎項（server 隨機放進還沒戳開的銘謝惠顧洞）
  async function boostPokeBoard(id: number, input: PokePrizeInput) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}/boost`, "post", input) as AdminPokeBoard[] | null
  }
  async function closePokeBoard(id: number) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}/close`, "post") as AdminPokeBoard[] | null
  }
  async function getPokeWins(id: number) {
    return await fetchApiBase(`/api/admin/poke/boards/${id}/wins`, "get") as AdminPokeWin[] | null
  }
  async function resolvePokeWin(holeId: number) {
    return await fetchApiBase(`/api/admin/poke/wins/${holeId}/resolve`, "post") as AdminPokeWin[] | null
  }
  async function grantPokeChances(input: PokeChanceGrantInput) {
    return await fetchApiBase(`/api/admin/poke/chances`, "post", input) as PokeChanceGrantResult | null
  }
  async function uploadPokePoster(file: Blob, fileName: string) {
    const form = new FormData()
    form.append("file", file, fileName)
    const result = await fetchApiBase(`/api/admin/poke/poster`, "post", form)
    return (result?.url as string | undefined) ?? null
  }
  //儲存失敗或放棄編輯時清掉剛上傳的海報：背景處理，失敗不通知（之後由圖片清理工具處理）
  async function deleteUnusedPokePosters(urls: string[]) {
    if (!urls.length) return
    await fetchApiBase(`/api/admin/poke/poster`, "delete", { urls }, undefined, { silentError: true })
  }

  return {
    usePokePage, getPokePage, getPokeNavStatus, getMyPokeStatus, pokeHole, getMyPokeWins,
    savePokeSettings, getAdminPokeBoards, getPokeChoices, createPokeBoard, updatePokeBoard, deletePokeBoard, openPokeBoard, boostPokeBoard, closePokeBoard,
    getPokeWins, resolvePokeWin, grantPokeChances, uploadPokePoster, deleteUnusedPokePosters,
  }
}
