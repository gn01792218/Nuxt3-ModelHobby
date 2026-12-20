import { GetObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "~/server/utils/S3";
import { resolveR2BucketName } from "~/utils/r2Cleanup";
import { isSafeR2ObjectKey } from "~/utils/watermark";

const MAX_BYTES = 15 * 1024 * 1024;

// owner 取回 R2 上的圖片原始內容：瀏覽器替既有圖片補加浮水印時要在 canvas 匯出，跨網域的公開網址會讓 canvas 無法匯出
// 只接受白名單 bucket 與單層檔名（不含斜線，垃圾區 trash/ 底下的檔案取不到），只回傳圖片
export default defineEventHandler(async (event) => {
  await requireOwner(event);
  const query = getQuery(event);
  const bucket = resolveR2BucketName(query.bucket);
  const key = typeof query.file === "string" && isSafeR2ObjectKey(query.file) ? query.file : null;
  if (!bucket || !key) {
    throw createError({ statusCode: 400, message: "圖片參數不正確" });
  }

  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key })).catch((error) => {
    if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) return null;
    throw error;
  });
  if (!object?.Body) throw createError({ statusCode: 404, message: "找不到圖片" });
  const contentType = object.ContentType ?? "";
  if (!contentType.startsWith("image/") || (object.ContentLength ?? 0) > MAX_BYTES) {
    //不讀內容就回錯時要關掉回應串流，否則連線會一直佔著 S3 client 的連線池
    (object.Body as { destroy?: () => void }).destroy?.();
    throw createError({ statusCode: 400, message: "不支援的檔案" });
  }

  setResponseHeaders(event, {
    "Content-Type": contentType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return Buffer.from(await object.Body.transformToByteArray());
});
