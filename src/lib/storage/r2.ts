import crypto from 'node:crypto';

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB

export interface R2StorageConfig {
  configured: boolean;
  provider: 'R2' | 'S3';
  endpointHost: string;
  bucketName: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  missingKeys: string[];
}

export function getR2StorageConfig(): R2StorageConfig {
  const accountId = process.env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucketName = process.env.R2_BUCKET_NAME?.trim() || '';

  const missingKeys: string[] = [];
  if (!accountId) missingKeys.push('R2_ACCOUNT_ID');
  if (!accessKeyId) missingKeys.push('R2_ACCESS_KEY_ID');
  if (!secretAccessKey) missingKeys.push('R2_SECRET_ACCESS_KEY');
  if (!bucketName) missingKeys.push('R2_BUCKET_NAME');

  const endpointOverride = process.env.R2_ENDPOINT?.trim();
  const endpointHost = endpointOverride
    ? new URL(endpointOverride).host
    : accountId
    ? `${accountId}.r2.cloudflarestorage.com`
    : '';

  return {
    configured: missingKeys.length === 0,
    provider: 'R2',
    endpointHost,
    bucketName,
    region: 'auto',
    accessKeyId,
    secretAccessKey,
    missingKeys,
  };
}

export function buildTenantObjectKey(params: {
  institutionId: string;
  category: string;
  studentId?: string | null;
  fileName: string;
}): string {
  const safeName = params.fileName
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  const scope = params.studentId ? `students/${params.studentId}` : 'institution';
  const id = crypto.randomUUID();
  return `${params.institutionId}/${params.category.toLowerCase()}/${scope}/${id}-${safeName}`;
}

export function validateDocumentRequest(params: {
  mimeType: string;
  sizeBytes: number;
  fileName: string;
}): { ok: true } | { ok: false; error: string } {
  if (!params.fileName.trim()) {
    return { ok: false, error: 'File name is required.' };
  }
  if (!ALLOWED_DOCUMENT_MIMES.has(params.mimeType)) {
    return {
      ok: false,
      error: `Unsupported file type (${params.mimeType}). Allowed: PDF, JPG, PNG, WebP.`,
    };
  }
  if (!Number.isFinite(params.sizeBytes) || params.sizeBytes <= 0 || params.sizeBytes > MAX_DOCUMENT_BYTES) {
    return {
      ok: false,
      error: `File size must be between 1 byte and ${MAX_DOCUMENT_BYTES / (1024 * 1024)} MB.`,
    };
  }
  return { ok: true };
}

function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

/**
 * Generates an AWS Signature Version 4 presigned URL for Cloudflare R2 (path-style S3 API).
 * Guarantees zero public URLs: expires in `expiresSeconds` (default 300s / 5 minutes).
 */
export function createPresignedR2Url(params: {
  config: Pick<R2StorageConfig, 'endpointHost' | 'bucketName' | 'region' | 'accessKeyId' | 'secretAccessKey'>;
  method: 'PUT' | 'GET';
  objectKey: string;
  expiresSeconds?: number;
  now?: Date;
}): string {
  const { config, method, objectKey } = params;
  const expires = Math.min(900, Math.max(60, params.expiresSeconds ?? 300));
  const now = params.now ?? new Date();

  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const canonicalUri = `/${config.bucketName}/${objectKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${config.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  });
  queryParams.sort();
  const canonicalQuerystring = queryParams.toString();

  const canonicalHeaders = `host:${config.endpointHost}\n`;
  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuerystring,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, config.region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');

  return `https://${config.endpointHost}${canonicalUri}?${canonicalQuerystring}&X-Amz-Signature=${signature}`;
}
