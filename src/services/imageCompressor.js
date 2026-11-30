const IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;

export async function compressImageToWebP(file, maxDimension = 1080, quality = 0.82) {
  const isImageMime = Boolean(file?.type && file.type.startsWith('image/'));
  const isImageExt = Boolean(file?.name && IMAGE_EXT_RE.test(file.name));
  if (!file || (!isImageMime && !isImageExt)) {
    throw new Error('Pilih berkas gambar yang valid (JPG, PNG, atau WebP).');
  }

  const drawToCompressedDataUrl = (source, rawW, rawH) => {
    const longest = Math.max(1, rawW, rawH);
    const scale = Math.min(1, maxDimension / longest);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(rawW * scale));
    canvas.height = Math.max(1, Math.round(rawH * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D tidak didukung pada browser ini.');
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    let encoded = canvas.toDataURL('image/webp', quality);
    if (!encoded.startsWith('data:image/webp')) {
      encoded = canvas.toDataURL('image/jpeg', quality);
    }
    return encoded;
  };

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      try {
        return drawToCompressedDataUrl(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close?.();
      }
    } catch {
      /* Fall back to HTMLImageElement loader below */
    }
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const result = drawToCompressedDataUrl(
          img,
          img.naturalWidth || img.width,
          img.naturalHeight || img.height,
        );
        URL.revokeObjectURL(url);
        resolve(result);
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca berkas gambar. Gunakan format JPG, PNG, atau WebP.'));
    };
    img.src = url;
  });
}

export function dataUrlToBlob(dataUrl) {
  const [meta, base64] = String(dataUrl || '').split(',');
  if (!meta || !base64) throw new Error('Data gambar tidak valid.');
  const mimeMatch = /data:([^;]+);base64/.exec(meta);
  const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
