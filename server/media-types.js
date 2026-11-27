/** Magic-byte detection shared by Express and Workers. Accepts any Uint8Array-like input. */
const view = (input) => new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength ?? input.length);
const label = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

export function inspectAudio(input) {
  const bytes = view(input);
  if (bytes.length < 12) return null;
  if (label(bytes, 0, 4) === 'RIFF' && label(bytes, 8, 4) === 'WAVE') return { extension: 'wav', mime: 'audio/wav' };
  if (label(bytes, 0, 4) === 'OggS') return { extension: 'ogg', mime: 'audio/ogg' };
  if (label(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)) return { extension: 'mp3', mime: 'audio/mpeg' };
  return null;
}

const MP4_BRANDS = ['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'dash', 'M4V ', 'mmp4', 'MSNV', 'f4v '];

export function inspectVideo(input) {
  const bytes = view(input);
  if (bytes.length < 16) return null;
  if (label(bytes, 4, 4) === 'ftyp' && MP4_BRANDS.includes(label(bytes, 8, 4))) return { extension: 'mp4', mime: 'video/mp4' };
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    const head = label(bytes, 0, Math.min(bytes.length, 64));
    if (head.includes('webm')) return { extension: 'webm', mime: 'video/webm' };
  }
  return null;
}
