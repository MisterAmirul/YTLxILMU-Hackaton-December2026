import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env';

const s3Client = new S3Client({ region: env.awsRegion });

export async function uploadDischargePdf(
  fileBuffer: Buffer,
  originalName: string,
  mrn?: string
): Promise<{ bucket: string; key: string }> {
  if (!env.s3BucketName) {
    throw new Error('S3_BUCKET_NAME is not configured');
  }

  const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const folder = mrn ? mrn.replace(/[^a-zA-Z0-9._-]/g, '_') : 'pending';
  const key = `discharges/${folder}/${Date.now()}-${safeName}`;

  await s3Client.send(
    new PutObjectCommand({
      Bucket: env.s3BucketName,
      Key: key,
      Body: fileBuffer,
      ContentType: 'application/pdf',
    })
  );

  return {
    bucket: env.s3BucketName,
    key,
  };
}

