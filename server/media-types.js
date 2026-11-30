/** Magic-byte detection shared by Express and Workers. Accepts any Uint8Array-like input. */
const view = (input) => new Uint8Array(input.buffer ?? input, input.byteOffset ?? 0, input.byteLength ?? input.length);
const label = (bytes, start, length) => String.fromCharCode(...bytes.subarray(start, start + length));

const MP4_BRANDS = ['isom', 'iso2', 'iso4', 'iso5', 'iso6', 'mp41', 'mp42', 'avc1', 'dash', 'M4V ', 'mmp4', 'MSNV', 'f4v '];
const M4A_AUDIO_BRANDS = ['M4A ', 'M4B ', 'mp42', 'mp41', 'isom', 'iso2', 'iso4', 'iso5', 'iso6', 'dash', 'MP4A', '3gp4', 'f4a '];

export function inspectAudio(input) {
  const bytes = view(input);
  if (bytes.length < 12) return null;
  if (label(bytes, 0, 4) === 'RIFF' && label(bytes, 8, 4) === 'WAVE') {
    return { extension: 'wav', mime: 'audio/wav' };
  }
  if (label(bytes, 0, 4) === 'OggS') {
    return { extension: 'ogg', mime: 'audio/ogg' };
  }
  if (bytes.length >= 16 && label(bytes, 4, 4) === 'ftyp' && M4A_AUDIO_BRANDS.includes(label(bytes, 8, 4))) {
    return { extension: 'm4a', mime: 'audio/mp4' };
  }
  if (label(bytes, 0, 3) === 'ID3') {
    return { extension: 'mp3', mime: 'audio/mpeg' };
  }
  // Scan up to 64 leading padding bytes for MPEG audio frame sync
  const limit = Math.min(bytes.length - 2, 64);
  for (let i = 0; i <= limit; i++) {
    if (bytes[i] === 0xff && (bytes[i + 1] & 0xe0) === 0xe0 && (bytes[i + 1] & 0x18) !== 0x08) {
      return { extension: 'mp3', mime: 'audio/mpeg' };
    }
    if (bytes[i] !== 0x00) break;
  }
  return null;
}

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
