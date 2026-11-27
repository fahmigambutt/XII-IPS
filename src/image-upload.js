export async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Pilih foto JPEG, PNG, atau WebP.');
  let image;
  try { image = await createImageBitmap(file); }
  catch { throw new Error('Foto tidak dapat dibaca. Pilih gambar JPEG, PNG, atau WebP yang valid.'); }
  try {
    const scale = Math.min(1, 1800 / image.width, 1800 / image.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Browser tidak dapat memproses foto. Coba browser terbaru.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', .84));
    if (!blob || blob.type !== 'image/webp') throw new Error('Browser belum mendukung unggahan WebP. Coba browser terbaru.');
    return new File([blob], 'foto.webp', { type: 'image/webp' });
  } finally { image.close(); }
}
