import { GetObjectCommand } from "@aws-sdk/client-s3";
import { s3 } from "~/server/utils/S3";
import { resolveR2BucketName } from "~/utils/r2Cleanup";
import { getR2FileName } from "~/utils/watermark";

const MAX_BYTES = 15 * 1024 * 1024;

// owner 取回 R2 上的圖片原始內容：瀏覽器替既有圖片補加浮水印時要在 canvas 匯出，跨網域的公開網址會讓 canvas 無法匯出
// 只接受白名單 bucket 與單層安全檔名（不含路徑，垃圾區 trash/ 底下的檔案取不到），只回傳圖片
export default defineEventHandler(async (event) => {
  await requireOwner(event);
  const query = getQuery(event);
  const bucket = resolveR2BucketName(query.bucket);
  const fileName = typeof query.file === "string" ? getR2FileName(query.file) : null;
  if (!bucket || !fileName || fileName !== query.file) {
    throw createError({ statusCode: 400, message: "圖片參數不正確" });
  }

  const object = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: fileName })).catch((error) => {
    if (error?.name === "NoSuchKey" || error?.$metadata?.httpStatusCode === 404) return null;
    throw error;
  });
  if (!object?.Body) throw createError({ statusCode: 404, message: "找不到圖片" });
  const contentType = object.ContentType ?? "";
  if (!contentType.startsWith("image/") || (object.ContentLength ?? 0) > MAX_BYTES) {
    throw createError({ statusCode: 400, message: "不支援的檔案" });
  }

  setResponseHeaders(event, {
    "Content-Type": contentType,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  return Buffer.from(await object.Body.transformToByteArray());
});
