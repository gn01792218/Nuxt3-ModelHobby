import { s3 } from "~/server/utils/S3";

import { DeleteObjectCommand } from "@aws-sdk/client-s3";
import { resolveR2BucketName } from "~/utils/r2Cleanup";

export default defineEventHandler(async (event) => {
  await requireOwner(event);
  const body = await readBody(event);
  const bucketName = resolveR2BucketName(body?.bucketName);
  const url = body?.url;
  if (!bucketName || typeof url !== "string" || !url) {
    throw createError({ statusCode: 400, statusMessage: "Missing bucketName or url" });
  }
  const fileName = url.split(`${bucketName}/`)[1] ?? url;

  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: fileName,
    })
  );

  return { success: true };
});