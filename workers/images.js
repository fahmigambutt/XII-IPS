import { PhotonImage, SamplingFilter, resize } from '@cf-wasm/photon/workerd';
import { InputError } from '../server/validation.js';

const label = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));
const fail = () => { throw new InputError('Gambar rusak atau format tidak didukung. Pilih JPEG, PNG, atau WebP.'); };
const limit = (format, width, height, extra = {}) => {
  if (!width || !height || width * height > 4 * 1024 * 1024) throw new InputError('Resolusi gambar terlalu besar. Unggah melalui dashboard agar foto diperkecil otomatis.');
  return { format, width, height, ...extra };
};

// Inspect dimensions before allocating a decoded bitmap in a 128 MB isolate.
export function inspectImage(input) {
  const bytes = new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length >= 33 && label(bytes, 0, 8) === '\x89PNG\r\n\x1a\n' && label(bytes, 12, 4) === 'IHDR' && view.getUint32(8) === 13) {
    const result = limit('png', view.getUint32(16), view.getUint32(20));
    let offset = 8;
    while (offset + 12 <= bytes.length) {
      const size = view.getUint32(offset), type = label(bytes, offset + 4, 4);
      if (offset + size + 12 > bytes.length || type === 'acTL') fail();
      offset += size + 12;
      if (type === 'IEND') return offset === bytes.length ? result : fail();
    }
    fail();
  }
  if (bytes.length >= 12 && label(bytes, 0, 4) === 'RIFF' && label(bytes, 8, 4) === 'WEBP') {
    if (view.getUint32(4, true) + 8 !== bytes.length) fail();
    let dimensions, pixels = 0, offset = 12;
    const chunks = [];
    while (offset + 8 <= bytes.length) {
      const type = label(bytes, offset, 4), length = view.getUint32(offset + 4, true), start = offset + 8;
      const end = start + length + (length % 2);
      if (end > bytes.length || ['ANIM', 'ANMF'].includes(type)) fail();
      if (type === 'VP8X') {
        if (length !== 10 || bytes[start] & 2) fail();
        dimensions = limit('webp', 1 + bytes[start + 4] + (bytes[start + 5] << 8) + (bytes[start + 6] << 16), 1 + bytes[start + 7] + (bytes[start + 8] << 8) + (bytes[start + 9] << 16));
      } else if (type === 'VP8 ') {
        if (length < 10 || bytes[start] & 1 || label(bytes, start + 3, 3) !== '\x9d\x01\x2a') fail();
        const decoded = limit('webp', view.getUint16(start + 6, true) & 0x3fff, view.getUint16(start + 8, true) & 0x3fff);
        if (dimensions && (dimensions.width !== decoded.width || dimensions.height !== decoded.height)) fail();
        dimensions = decoded; pixels++;
      } else if (type === 'VP8L') {
        if (length < 5 || bytes[start] !== 0x2f || bytes[start + 4] >> 5) fail();
        const bits = view.getUint32(start + 1, true);
        const decoded = limit('webp', (bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
        if (dimensions && (dimensions.width !== decoded.width || dimensions.height !== decoded.height)) fail();
        dimensions = decoded; pixels++;
      } else if (!['ALPH', 'ICCP', 'EXIF', 'XMP '].includes(type)) fail();
      chunks.push({ type, start: offset, end }); offset = end;
    }
    if (offset !== bytes.length || pixels !== 1 || !dimensions) fail();
    return { ...dimensions, chunks };
  }
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset + 4 <= bytes.length) {
      if (bytes[offset++] !== 0xff) fail();
      while (bytes[offset] === 0xff) offset++;
      const marker = bytes[offset++];
      if (marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(offset);
      if (length < 2 || offset + length > bytes.length) fail();
      if ([0xc0, 0xc1, 0xc2].includes(marker)) {
        if (length < 8) fail();
        return limit('jpeg', view.getUint16(offset + 5), view.getUint16(offset + 3));
      }
      offset += length;
    }
  }
  return fail();
}

function cleanWebP(bytes, image) {
  const chunks = image.chunks.filter(({ type }) => !['EXIF', 'XMP ', 'ICCP'].includes(type));
  const length = 12 + chunks.reduce((sum, chunk) => sum + chunk.end - chunk.start, 0);
  const result = new Uint8Array(length);
  result.set(bytes.subarray(0, 12));
  new DataView(result.buffer).setUint32(4, length - 8, true);
  let offset = 12;
  for (const chunk of chunks) {
    result.set(bytes.subarray(chunk.start, chunk.end), offset);
    if (chunk.type === 'VP8X') result[offset + 8] &= ~(0x20 | 0x08 | 0x04);
    offset += chunk.end - chunk.start;
  }
  return result;
}

export async function normalizeImage(input) {
  const bytes = new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength);
  const image = inspectImage(bytes);
  // Dashboard decodes/resizes WebP first; don't repeat expensive encoding here.
  if (image.format === 'webp' && image.width <= 1800 && image.height <= 1800) return { buffer: cleanWebP(bytes, image), mime: 'image/webp' };
  let source, output;
  try {
    source = PhotonImage.new_from_byteslice(bytes);
    const scale = Math.min(1, 1800 / image.width, 1800 / image.height);
    output = scale < 1 ? resize(source, Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)), SamplingFilter.Triangle) : source;
    return { buffer: output.get_bytes_webp(), mime: 'image/webp' };
  } catch { return fail(); }
  finally { if (output && output !== source) output.free(); source?.free(); }
}

export function inspectAudio(input) {
  const bytes = new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength);
  if (bytes.length < 12) return null;
  if (label(bytes, 0, 4) === 'RIFF' && label(bytes, 8, 4) === 'WAVE') return { extension: 'wav', mime: 'audio/wav' };
  if (label(bytes, 0, 4) === 'OggS') return { extension: 'ogg', mime: 'audio/ogg' };
  if (label(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { extension: 'mp3', mime: 'audio/mpeg' };
  return null;
}
