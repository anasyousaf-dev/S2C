import multer from 'multer';
import { AppError } from './errors';
import { storage } from './storage';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype.toLowerCase())) {
      cb(
        new AppError(
          400,
          'Only JPG, PNG, or WebP images are allowed (max 5 MB)',
          'INVALID_FILE_TYPE',
        ),
      );
      return;
    }
    cb(null, true);
  },
});

function detectImageExt(buffer: Buffer, mimeHint?: string): 'jpg' | 'png' | 'webp' {
  // Check magic bytes
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  if (mimeHint?.includes('png')) return 'png';
  if (mimeHint?.includes('webp')) return 'webp';
  if (mimeHint?.includes('jpeg') || mimeHint?.includes('jpg')) return 'jpg';
  throw new AppError(
    400,
    'Uploaded file is not a valid JPG, PNG, or WebP image',
    'INVALID_IMAGE_DATA',
  );
}

export async function saveUploadedImage(
  folder: 'documents' | 'proofs',
  prefix: string,
  file?: Express.Multer.File,
  base64Input?: string,
): Promise<string | null> {
  let buffer: Buffer | null = null;
  let mimeHint: string | undefined;

  if (file?.buffer && file.buffer.length > 0) {
    if (file.buffer.length > MAX_IMAGE_BYTES) {
      throw new AppError(400, 'Image exceeds maximum size of 5 MB', 'FILE_TOO_LARGE');
    }
    buffer = file.buffer;
    mimeHint = file.mimetype;
  } else if (base64Input && base64Input.trim().length > 0) {
    const match = base64Input.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      mimeHint = match[1].toLowerCase();
      if (!ALLOWED_MIME.has(mimeHint)) {
        throw new AppError(
          400,
          'Only JPG, PNG, or WebP images are allowed',
          'INVALID_FILE_TYPE',
        );
      }
      buffer = Buffer.from(match[2], 'base64');
    } else {
      buffer = Buffer.from(base64Input.trim(), 'base64');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new AppError(400, 'Image exceeds maximum size of 5 MB', 'FILE_TOO_LARGE');
    }
  }

  if (!buffer || buffer.length === 0) return null;

  const ext = detectImageExt(buffer, mimeHint);
  const rel = `${folder}/${prefix}-${Date.now()}.${ext}`;
  return storage.saveBuffer(rel, buffer);
}

export function mimeForPath(filePath: string): string {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/jpeg';
}
