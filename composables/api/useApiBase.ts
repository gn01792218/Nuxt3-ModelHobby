import { useMyModelStore } from "~/store/useMyModelStore";
import useMyToast from "../useMyToast";

export default () => {
  const { apiBaseUrl } = useRuntimeConfig().public
  const { setLoadingState } = useMyModelStore()
  const { sendToast } = useMyToast()
  const supabase = useSupabaseClient()

  // 瀏覽器端送出前先取一次 session：token 快過期或已過期（例如分頁閒置很久）時會先刷新並寫回 cookie，
  // 避免剛切回分頁時請求帶著過期 token 被 requireOwner 擋掉；未過期只讀本機資料。SSR 直接用請求帶來的 cookie，不處理
  async function ensureFreshSession() {
    if (!import.meta.client) return
    await supabase.auth.getSession().catch(() => null)
  }

  // 共享的錯誤處理邏輯
  function handleError(error: any, showToast: boolean = true) {
    const errorMessage = 
      error?.response?._data?.message || 
      error?.data?.message || 
      error?.message || 
      '請求發生錯誤,請稍後再嘗試';

    if (showToast) {
      sendToast({ 
        title: '請求發生錯誤,請稍後再嘗試',
        description: errorMessage,
        icon: 'i-heroicons-exclamation-circle-16-solid',
        color: 'red',
        timeout: 0
      });
    }

    setLoadingState(false);
  }

  /**
   * $fetch 版本 - 適合並發請求、文件上傳、用戶交互
   * @param url 請求路徑
   * @param method HTTP 方法
   * @param body 請求體
   * @param responseType 回應格式，取回檔案內容時傳 'blob'
   * @param options silentError：失敗時只回傳 null，不跳錯誤通知、不動全站 loading（用於背景補抓的非必要資料）；onError：失敗時收到 HTTP 狀態碼（網路錯誤沒有狀態碼），呼叫端要依狀態決定下一步時用
   */
  async function fetchApiBase(
    url: string,
    method: 'post' | 'get' | 'delete' | 'patch' | 'put',
    body?: any,
    responseType?: 'json' | 'blob',
    options?: { silentError?: boolean, onError?: (statusCode: number | undefined) => void }
  ): Promise<any> {
    const isFormData = body instanceof FormData;

    try {
      await ensureFreshSession();
      const data = await $fetch(url, {
        baseURL: apiBaseUrl as string,
        method,
        body: isFormData ? body : JSON.stringify(body),
        headers: isFormData ? {} : { 'Content-Type': 'application/json' },
        responseType,
      });
      
      return data as unknown as any;
    } catch (error: any) {
      if (!options?.silentError) handleError(error);
      options?.onError?.(error?.statusCode ?? error?.response?.status);
      return null;
    }
  }

  /**
   * useFetch 版本 - 適合 SSR、頁面初始數據、響應式狀態
   * 注意:這個方法返回 { data, pending, error, refresh } 響應式對象
   * @param url 請求路徑
   * @param method HTTP 方法
   * @param body 請求體
   * @param options useFetch 額外選項
   */
  function useFetchApi<T = any>(
    url: string,
    method: 'post' | 'get' | 'delete' | 'patch' | 'put',
    body?: any,
    options?: any
  ) {
    const isFormData = body instanceof FormData;
    // silentError：失敗時不跳錯誤通知（用於非必要資訊，或同一個 key 會在很多元件實例各呼叫一次的情況，避免一次失敗跳出一整串通知）
    const { silentError, ...fetchOptions } = options ?? {};

    return useFetch<T>(url, {
      baseURL: apiBaseUrl as string,
      method,
      body: isFormData ? body : JSON.stringify(body),
      headers: isFormData ? {} : { 'Content-Type': 'application/json' },
      ...fetchOptions,
      async onRequest(context: any) {
        await ensureFreshSession();
        if (options?.onRequest) await options.onRequest(context);
      },
      onResponse({ response }) {
        // 成功時的處理
        if (options?.onResponse) {
          options.onResponse({ response });
        }
      },
      onResponseError({ response }) {
        // 錯誤時的處理
        if (silentError) setLoadingState(false);
        else handleError(response);
        if (options?.onResponseError) {
          options.onResponseError({ response });
        }
      }
    });
  }

  // 便捷方法 - $fetch 版本
  const get = (url: string, body?: any) => fetchApiBase(url, 'get', body);
  const post = (url: string, body?: any) => fetchApiBase(url, 'post', body);
  const put = (url: string, body?: any) => fetchApiBase(url, 'put', body);
  const patch = (url: string, body?: any) => fetchApiBase(url, 'patch', body);
  const del = (url: string, body?: any) => fetchApiBase(url, 'delete', body);

  // 便捷方法 - useFetch 版本
  const useGet = <T = any>(url: string, options?: any) => useFetchApi<T>(url, 'get', undefined, options);
  const usePost = <T = any>(url: string, body?: any, options?: any) => useFetchApi<T>(url, 'post', body, options);
  const usePut = <T = any>(url: string, body?: any, options?: any) => useFetchApi<T>(url, 'put', body, options);
  const usePatch = <T = any>(url: string, body?: any, options?: any) => useFetchApi<T>(url, 'patch', body, options);
  const useDel = <T = any>(url: string, options?: any) => useFetchApi<T>(url, 'delete', undefined, options);

  return {
    // $fetch 版本 - 用於並發請求、上傳等場景
    fetchApiBase,
    get,
    post,
    put,
    patch,
    delete: del,
    // useFetch 版本 - 用於 SSR、響應式數據
    useFetchApi,
    useGet,
    usePost,
    usePut,
    usePatch,
    useDelete: useDel
  };
};