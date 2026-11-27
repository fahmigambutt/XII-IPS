export async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Pilih foto JPEG, PNG, atau WebP.');
  }
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error('Foto tidak dapat dibaca. Pilih gambar JPEG, PNG, atau WebP yang valid.');
  }
  try {
    const scale = Math.min(1, 1800 / image.width, 1800 / image.height);
    const width = Math.max(1, Math.round(image.width * scale));
    const height = Math.max(1, Math.round(image.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Browser tidak dapat memproses foto. Coba browser terbaru.');
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84));
    if (!blob || blob.type !== 'image/webp') {
      throw new Error('Browser belum mendukung unggahan WebP. Coba browser terbaru.');
    }
    const prepared = new File([blob], 'foto.webp', { type: 'image/webp' });
    Object.defineProperties(prepared, {
      width: { value: width, enumerable: true },
      height: { value: height, enumerable: true },
      ratio: { value: Math.round((width / height) * 1000) / 1000, enumerable: true },
    });
    return prepared;
  } finally {
    image.close();
  }
}

/**
 * Reads intrinsic video ratio and captures an authentic poster frame from the video itself.
 * Gracefully returns null if browser video decoding is unavailable.
 */
export async function inspectVideoFile(file) {
  if (!file || !['video/mp4', 'video/webm'].includes(file.type)) return null;
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.preload = 'metadata';
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 4500);
      video.onloadeddata = () => { clearTimeout(timer); resolve(); };
      video.onerror = () => { clearTimeout(timer); reject(new Error('decode')); };
      video.src = objectUrl;
    });
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;
    const ratio = Math.round((width / height) * 1000) / 1000;
    if (Number.isFinite(video.duration) && video.duration > 0.2) {
      video.currentTime = Math.min(1, video.duration * 0.15);
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 1200);
        video.onseeked = () => { clearTimeout(timer); resolve(); };
      });
    }
    const scale = Math.min(1, 1280 / width, 1280 / height);
    const cw = Math.max(1, Math.round(width * scale));
    const ch = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ratio, posterFile: null };
    ctx.drawImage(video, 0, 0, cw, ch);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82));
    const posterFile = blob ? new File([blob], 'video-poster.webp', { type: 'image/webp' }) : null;
    return { ratio, posterFile };
  } catch {
    return null;
  } finally {
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}
