import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { logger } from '../utils/logger';
import crypto from 'crypto';
import path from 'path';

// Initialize S3 client
const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1',
  credentials: process.env.AWS_ACCESS_KEY_ID ? {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  } : undefined, // Use default credentials chain if not specified
});

const BUCKET_NAME = process.env.AWS_S3_BUCKET || 'solo-vivo-media';

// Folder structure in S3
export const S3_FOLDERS = {
  WHATSAPP_MEDIA: 'whatsapp',
  ENSAIO_IMAGES: 'ensaios/images',
  ENSAIO_DOCUMENTS: 'ensaios/documents',
  REPORTS: 'reports',
  LOGOS: 'logos',
} as const;

export interface UploadResult {
  success: boolean;
  key?: string;
  url?: string;
  error?: string;
}

export interface FileMetadata {
  contentType: string;
  size: number;
  lastModified?: Date;
}

/**
 * Generate a unique file key for S3
 */
function generateFileKey(folder: string, originalName: string, userId?: string): string {
  const timestamp = Date.now();
  const randomId = crypto.randomBytes(8).toString('hex');
  const ext = path.extname(originalName) || '';
  const safeName = path.basename(originalName, ext)
    .replace(/[^a-zA-Z0-9-_]/g, '_')
    .substring(0, 50);
  
  const userPrefix = userId ? `${userId}/` : '';
  return `${folder}/${userPrefix}${timestamp}-${randomId}-${safeName}${ext}`;
}

/**
 * Get content type from file extension
 */
function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.mp3': 'audio/mpeg',
    '.mp4': 'video/mp4',
    '.wav': 'audio/wav',
    '.ogg': 'audio/ogg',
  };
  return mimeTypes[ext] || 'application/octet-stream';
}

/**
 * Upload a file buffer to S3
 */
export async function uploadFile(
  buffer: Buffer,
  folder: string,
  filename: string,
  options?: {
    userId?: string;
    contentType?: string;
    metadata?: Record<string, string>;
  }
): Promise<UploadResult> {
  try {
    const key = generateFileKey(folder, filename, options?.userId);
    const contentType = options?.contentType || getContentType(filename);

    const command = new PutObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      Metadata: options?.metadata,
    });

    await s3Client.send(command);

    const url = `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;

    logger.info('File uploaded to S3', { key, contentType, size: buffer.length });

    return {
      success: true,
      key,
      url,
    };
  } catch (error: any) {
    logger.error('Failed to upload file to S3:', error);
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Upload a file from a URL (e.g., from Twilio)
 */
export async function uploadFromUrl(
  sourceUrl: string,
  folder: string,
  filename: string,
  options?: {
    userId?: string;
    auth?: { username: string; password: string };
  }
): Promise<UploadResult> {
  try {
    const axios = (await import('axios')).default;
    
    const requestConfig: any = {
      responseType: 'arraybuffer',
      timeout: 60000, // 60 second timeout for large files
    };

    // Add auth if provided (for Twilio media URLs)
    if (options?.auth) {
      requestConfig.auth = options.auth;
    }

    const response = await axios.get(sourceUrl, requestConfig);
    const buffer = Buffer.from(response.data);
    const contentType = response.headers['content-type'] || getContentType(filename);

    return await uploadFile(buffer, folder, filename, {
      userId: options?.userId,
      contentType,
    });
  } catch (error: any) {
    logger.error('Failed to upload file from URL:', { url: sourceUrl, error: error.message });
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Get a signed URL for temporary access to a private file
 */
export async function getSignedDownloadUrl(
  key: string,
  expiresIn: number = 3600 // 1 hour default
): Promise<string | null> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const signedUrl = await getSignedUrl(s3Client, command, { expiresIn });
    return signedUrl;
  } catch (error: any) {
    logger.error('Failed to generate signed URL:', error);
    return null;
  }
}

/**
 * Get file content from S3
 */
export async function getFile(key: string): Promise<Buffer | null> {
  try {
    const command = new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const response = await s3Client.send(command);
    
    if (response.Body) {
      const chunks: Uint8Array[] = [];
      for await (const chunk of response.Body as any) {
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    }
    
    return null;
  } catch (error: any) {
    logger.error('Failed to get file from S3:', error);
    return null;
  }
}

/**
 * Check if a file exists in S3
 */
export async function fileExists(key: string): Promise<boolean> {
  try {
    const command = new HeadObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    await s3Client.send(command);
    return true;
  } catch (error: any) {
    if (error.name === 'NotFound') {
      return false;
    }
    throw error;
  }
}

/**
 * Delete a file from S3
 */
export async function deleteFile(key: string): Promise<boolean> {
  try {
    const command = new DeleteObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    await s3Client.send(command);
    logger.info('File deleted from S3', { key });
    return true;
  } catch (error: any) {
    logger.error('Failed to delete file from S3:', error);
    return false;
  }
}

/**
 * Get file metadata
 */
export async function getFileMetadata(key: string): Promise<FileMetadata | null> {
  try {
    const command = new HeadObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
    });

    const response = await s3Client.send(command);
    
    return {
      contentType: response.ContentType || 'application/octet-stream',
      size: response.ContentLength || 0,
      lastModified: response.LastModified,
    };
  } catch (error: any) {
    logger.error('Failed to get file metadata:', error);
    return null;
  }
}

/**
 * Generate a public URL for a file (assumes bucket has public access policy)
 */
export function getPublicUrl(key: string): string {
  return `https://${BUCKET_NAME}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${key}`;
}

/**
 * Upload a PDF report and return the URL
 */
export async function uploadReport(
  pdfBuffer: Buffer,
  ensaioId: string,
  ensaioName: string
): Promise<UploadResult> {
  const timestamp = new Date().toISOString().split('T')[0];
  const safeName = ensaioName.replace(/[^a-zA-Z0-9-_]/g, '_').substring(0, 30);
  const filename = `relatorio-${safeName}-${timestamp}.pdf`;

  return await uploadFile(pdfBuffer, S3_FOLDERS.REPORTS, filename, {
    userId: ensaioId, // Use ensaioId as folder prefix
    contentType: 'application/pdf',
    metadata: {
      ensaioId,
      generatedAt: new Date().toISOString(),
    },
  });
}

