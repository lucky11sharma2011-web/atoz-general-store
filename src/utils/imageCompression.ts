import { supabase } from '../lib/supabase';

const MAX_BYTES = 90 * 1024; // 90 KB target for fast 4G & minimal Supabase Storage egress

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image for compression.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas compression failed.'));
      },
      type,
      quality
    );
  });
}

/**
 * Resizes an image to max 800px width and compresses it to WebP (quality 0.78),
 * stepping down quality if needed to keep the output under 120 KB.
 */
/**
 * Resizes an image to max 700px width and compresses it to WebP (quality 0.72),
 * stepping down quality if needed to keep the output under 90 KB.
 */
export async function compressImageToWebP(
  file: File,
  maxWidth = 700,
  initialQuality = 0.72
): Promise<File> {
  const img = await loadImageElement(file);
  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const targetWidth = Math.round(img.width * scale);
  const targetHeight = Math.round(img.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let quality = initialQuality;
  let blob = await canvasToBlob(canvas, 'image/webp', quality);

  while (blob.size > MAX_BYTES && quality > 0.45) {
    quality = Number((quality - 0.1).toFixed(2));
    blob = await canvasToBlob(canvas, 'image/webp', quality);
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'upload';
  return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
}

/**
 * Compresses an image to WebP (<120KB) and uploads it to Supabase Storage
 * with Cache-Control: 31536000 (1 year), or returns a compressed data URL in Demo Mode.
 */
export async function uploadCompressedImage(
  bucket: 'product-images' | 'payment-proofs',
  folder: string,
  file: File
): Promise<string> {
  const compressed = await compressImageToWebP(file, 700, 0.72);

  if (!supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Failed to read compressed image.'));
      };
      reader.onerror = () => reject(new Error('Failed to read compressed image.'));
      reader.readAsDataURL(compressed);
    });
  }

  const filePath = `${folder}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}.webp`;

  const { error } = await supabase.storage
    .from(bucket)
    .upload(filePath, compressed, {
      upsert: true,
      cacheControl: '31536000',
      contentType: 'image/webp',
    });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * Deletes an uploaded file from any public Supabase Storage bucket by its public URL.
 */
export async function deleteStorageImage(
  bucket: 'product-images' | 'payment-proofs',
  publicUrl?: string | null
): Promise<void> {
  if (!supabase || !publicUrl) return;
  const marker = `/${bucket}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return;

  const objectPath = decodeURIComponent(
    publicUrl.slice(idx + marker.length).split('?')[0]
  );
  if (!objectPath) return;

  const { error } = await supabase.storage.from(bucket).remove([objectPath]);
  if (error) {
    console.error(`Failed to delete from ${bucket}:`, error.message);
  }
}

/**
 * Deletes an uploaded payment screenshot from the `payment-proofs` bucket
 * once an admin verifies or rejects the payment, saving free-tier storage.
 */
export async function deletePaymentProof(publicUrl?: string | null): Promise<void> {
  await deleteStorageImage('payment-proofs', publicUrl);
}
