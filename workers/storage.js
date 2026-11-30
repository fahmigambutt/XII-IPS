import { InputError } from '../server/validation.js';
import { sha256 } from './security.js';

export const D1_CHUNK_BYTES = 512 * 1024;
export const D1_FILE_MAX_BYTES = 10 * 1024 * 1024;
const chunkBytes = D1_CHUNK_BYTES;
const maxFileBytes = D1_FILE_MAX_BYTES;

async function asBytes(value) {
  if (typeof value === 'string') return new TextEncoder().encode(value);
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (typeof value?.arrayBuffer === 'function') return new Uint8Array(await value.arrayBuffer());
  throw new TypeError('Berkas unggahan tidak valid.');
}

function descriptor(row) {
  const metadata = { contentType: row.mime };
  return {
    key: row.name,
    size: Number(row.bytes),
    etag: row.etag,
    httpEtag: `"${row.etag}"`,
    uploaded: new Date(row.uploaded_at),
    httpMetadata: metadata,
    writeHttpMetadata(headers) { headers.set('Content-Type', metadata.contentType); },
  };
}

/** Immutable, small-file storage when an account has not enabled R2 yet. */
export class D1Storage {
  constructor(db) { this.db = db; }

  async head(name) {
    const row = await this.db.prepare('SELECT * FROM asset_objects WHERE name=?').bind(name).first();
    return row ? descriptor(row) : null;
  }

  async describeMany(names) {
    if (!names.length) return [];
    const rows = (await this.db.prepare('SELECT * FROM asset_objects WHERE name IN (SELECT value FROM json_each(?))').bind(JSON.stringify(names)).all()).results;
    return rows.map(descriptor);
  }

  async put(name, value, options = {}) {
    const bytes = await asBytes(value);
    if (bytes.byteLength > maxFileBytes) throw new InputError('Penyimpanan D1 menerima file maksimal 10 MB. Aktifkan R2 untuk file hingga 12 MB.', 413);
    const mime = options.httpMetadata instanceof Headers ? options.httpMetadata.get('Content-Type') : options.httpMetadata?.contentType;
    const row = { name, mime: mime || 'application/octet-stream', bytes: bytes.byteLength, etag: await sha256(bytes), uploaded_at: new Date().toISOString() };
    const statements = [this.db.prepare('INSERT OR IGNORE INTO asset_objects(name,mime,bytes,etag,uploaded_at) VALUES(?,?,?,?,?)').bind(row.name, row.mime, row.bytes, row.etag, row.uploaded_at)];
    for (let offset = 0, index = 0; offset < bytes.byteLength; offset += chunkBytes, index++) {
      const chunk = bytes.subarray(offset, Math.min(offset + chunkBytes, bytes.byteLength));
      // Binding ArrayBuffer makes D1 serialize every byte as a JSON number.
      // Native base64 conversion keeps upload CPU and bridge payload bounded.
      const encoded = Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength).toString('base64');
      // An existing object with different bytes owns its name. A concurrent
      // identical restore can only insert the same chunks, never overwrite.
      statements.push(this.db.prepare(`INSERT OR IGNORE INTO asset_chunks(name,chunk_index,data,encoding)
        SELECT ?,?,?,'base64' WHERE EXISTS(SELECT 1 FROM asset_objects WHERE name=? AND etag=? AND bytes=?)`).bind(name, index, encoded, name, row.etag, row.bytes));
    }
    const result = await this.db.batch(statements);
    return result[0].meta.changes ? descriptor(row) : null;
  }

  async get(name, options = {}) {
    const requested = options?.range;
    let first = 0, last = Math.ceil(maxFileBytes / chunkBytes);
    if (requested && !(requested instanceof Headers) && requested.suffix === undefined && Number.isSafeInteger(requested.offset) && Number.isSafeInteger(requested.length) && requested.offset >= 0 && requested.length > 0) {
      first = Math.floor(requested.offset / chunkBytes);
      last = Math.floor((requested.offset + requested.length - 1) / chunkBytes);
    }
    // New chunks cross the D1 bridge as base64 text. Legacy binary chunks use
    // HEX so neither representation becomes an expensive array of numbers.
    const rows = (await this.db.prepare(`SELECT object.name,object.mime,object.bytes,object.etag,object.uploaded_at,chunk.chunk_index,chunk.encoding,
      CASE WHEN chunk.encoding='base64' THEN chunk.data ELSE hex(chunk.data) END AS data
      FROM asset_objects AS object LEFT JOIN asset_chunks AS chunk
      ON chunk.name=object.name AND chunk.chunk_index BETWEEN ? AND ?
      WHERE object.name=? ORDER BY chunk.chunk_index`).bind(first, last, name).all()).results;
    const row = rows[0];
    if (!row) return null;
    const size = Number(row.bytes);
    let offset = 0, length = size;
    if (requested instanceof Headers) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(requested.get('Range') || '');
      if (match) {
        if (!match[1]) offset = Math.max(0, size - Number(match[2]));
        else offset = Number(match[1]);
        length = match[1] && match[2] ? Math.min(size - offset, Number(match[2]) - offset + 1) : size - offset;
      }
    } else if (requested) {
      if (requested.suffix !== undefined) offset = Math.max(0, size - Number(requested.suffix));
      else offset = Number(requested.offset || 0);
      length = Math.min(size - offset, requested.length === undefined ? size - offset : Number(requested.length));
    }
    if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(length) || offset < 0 || offset > size || length < 0) throw new InputError('Rentang berkas tidak valid.', 416);
    const buffer = new Uint8Array(length);
    let copied = 0;
    for (const chunk of rows) {
      const decoded = Buffer.from(chunk.data, chunk.encoding === 'base64' ? 'base64' : 'hex');
      const chunkStart = Number(chunk.chunk_index) * chunkBytes;
      const start = Math.max(offset, chunkStart), end = Math.min(offset + length, chunkStart + decoded.byteLength);
      if (end > start) { buffer.set(decoded.subarray(start - chunkStart, end - chunkStart), start - offset); copied += end - start; }
    }
    if (copied !== length) throw new InputError('Berkas pada penyimpanan D1 tidak lengkap.', 409);
    const result = descriptor(row);
    if (requested) result.range = { offset, length };
    result.body = new ReadableStream({ start(controller) { if (length) controller.enqueue(buffer); controller.close(); } });
    result.arrayBuffer = async () => buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    return result;
  }

  async delete(name) {
    const names = Array.isArray(name) ? name : [name];
    await this.db.batch(names.flatMap(value => [
      this.db.prepare('DELETE FROM asset_chunks WHERE name=?').bind(value),
      this.db.prepare('DELETE FROM asset_objects WHERE name=?').bind(value),
    ]));
  }
}

/** New uploads use R2; existing D1 objects keep their original URLs. */
export class HybridStorage {
  constructor(r2, db) {
    this.r2 = r2;
    this.db = db;
    this.legacy = new D1Storage(db);
    this.legacyNames = null;
  }

  async hasLegacy(name) {
    if (!this.legacyNames) this.legacyNames = this.db.prepare('SELECT name FROM asset_objects').all().then(result => new Set(result.results.map(row => row.name)));
    return (await this.legacyNames).has(name);
  }

  async legacyKeys(names) {
    if (!names.length) return new Set();
    await this.hasLegacy(names[0]);
    const existing = await this.legacyNames;
    return new Set(names.filter(name => existing.has(name)));
  }

  async head(name) {
    const object = await this.r2.head(name);
    return object || (await this.hasLegacy(name) ? this.legacy.head(name) : null);
  }

  async get(name, options) {
    const object = await this.r2.get(name, options);
    return object || (await this.hasLegacy(name) ? this.legacy.get(name, options) : null);
  }

  async put(name, value, options = {}) {
    if (await this.hasLegacy(name)) return null;
    return this.r2.put(name, value, { ...options, onlyIf: options.onlyIf || new Headers({ 'If-None-Match': '*' }) });
  }

  async delete(name) {
    return this.r2.delete(name);
  }
}
