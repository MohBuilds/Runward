import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";

// Player photos in a private Neon Storage bucket. The PHOTOS_S3_* names are for hosts such as
// Vercel that keep the AWS_* ones for themselves. Without a bucket, photos stay in Postgres.
const env = process.env;
const endpoint = () => env.PHOTOS_S3_ENDPOINT || env.AWS_ENDPOINT_URL_S3;
export const bucketReady = () => !!endpoint();
const bucket = () => env.PHOTOS_BUCKET || "whorunhere";

let client: S3Client | undefined;
const s3 = () => client ??= new S3Client({
  endpoint: endpoint(), forcePathStyle: true, region: env.PHOTOS_S3_REGION || env.AWS_REGION,
  ...(env.PHOTOS_S3_KEY_ID && { credentials: { accessKeyId: env.PHOTOS_S3_KEY_ID, secretAccessKey: env.PHOTOS_S3_SECRET! } }),
});

/** Every upload gets a new key, so a changed photo is never confused with the old one. */
export async function putPhoto(bytes: Buffer) {
  const key = `avatars/${randomUUID()}.jpg`;
  await s3().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: bytes, ContentType: "image/jpeg" }));
  return key;
}

export async function getPhoto(key: string) {
  const object = await s3().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  return Buffer.from(await object.Body!.transformToByteArray());
}

export async function deletePhoto(key: string) {
  await s3().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}
