import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import { compressImageToWebP } from '../../services/imageCompressor.js';
import { uploadMediaAsset } from '../../services/storageService.js';

export default function AdminMemoriesTab({ memories = [], onChange, onSave, saving }) {
  const [uploadingId, setUploadingId] = useState('');
  const [error, setError] = useState('');

  const addMemory = () => {
    const nextNum = String(memories.length + 1).padStart(2, '0');
    const created = {
      id: `mem-${Date.now()}`,
      code: `FRAME ${nextNum} // 2026`,
      title: `Momen Kebersamaan #${nextNum}`,
      date: '2026',
      description: '',
      photo: '',
    };
    onChange([...memories, created]);
  };

  const updateItem = (id, patch) => {
    onChange(memories.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= memories.length) return;
    const copy = [...memories];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    onChange(copy);
  };

  const removeItem = async (id) => {
    const nextMemories = memories.filter((m) => m.id !== id);
    onChange(nextMemories);
    await onSave(nextMemories);
  };

  const handlePhotoUpload = async (id, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingId(id);
    try {
      const webp = await compressImageToWebP(file, 1280, 0.84);
      const url = await uploadMediaAsset(webp);
      const nextMemories = memories.map((m) => (m.id === id ? { ...m, photo: url } : m));
      onChange(nextMemories);
      await onSave(nextMemories);
    } catch (err) {
      setError(err.message || 'Gagal memproses foto kenangan.');
    } finally {
      setUploadingId('');
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Galeri Foto Kenangan (Room 4 — 35mm Rail)</h2>
          <p className="text-xs text-slate-400">
            Foto otomatis dikompres ke WebP (maks lebar 1280px). Atur urutan tampil menggunakan tombol panah.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={addMemory}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Momen</span>
          </button>

          <button
            type="button"
            onClick={onSave}
            disabled={saving || Boolean(uploadingId)}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Menyimpan…' : 'Simpan Semua Kenangan'}
          </button>
        </div>
      </div>

      {error && <p className="text-xs text-rose-400">{error}</p>}

      <div className="flex flex-col gap-4">
        {memories.map((item, idx) => (
          <div
            key={item.id}
            className="bg-slate-900 border border-slate-800 rounded-xl p-4 sm:p-5 grid md:grid-cols-[230px_1fr] gap-4 items-start"
          >
            <div className="flex flex-col gap-2">
              <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-500">
                {item.photo ? (
                  <img src={item.photo} alt={item.title} className="w-full h-full object-cover" />
                ) : (
                  <span>Frame Slate Default</span>
                )}
              </div>

              <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingId === item.id ? 'Mengompres…' : 'Upload Foto WebP'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => handlePhotoUpload(item.id, e)}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-amber-400">
                  URUTAN #{String(idx + 1).padStart(2, '0')}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Geser naik"
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === memories.length - 1}
                    aria-label="Geser turun"
                    className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Hapus momen"
                    className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs text-slate-300 mb-1">Judul Momen</label>
                  <input
                    type="text"
                    value={item.title || ''}
                    onChange={(e) => updateItem(item.id, { title: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Tahun / Tanggal</label>
                  <input
                    type="text"
                    value={item.date || ''}
                    onChange={(e) =>
                      updateItem(item.id, {
                        date: e.target.value,
                        code: `FRAME ${String(idx + 1).padStart(2, '0')} // ${e.target.value || 'ARCHIVE'}`,
                      })
                    }
                    placeholder="Mis. Mei 2026"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Cerita / Keterangan Singkat</label>
                <textarea
                  rows={2}
                  value={item.description || ''}
                  onChange={(e) => updateItem(item.id, { description: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
