import React, { useMemo, useState } from 'react';
import { Search, Trash2, Upload } from 'lucide-react';
import { compressImageToWebP } from '../../services/imageCompressor.js';
import { uploadMediaAsset } from '../../services/storageService.js';

export default function AdminStudentsTab({ students = [], onChange, onSave, saving }) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(1);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.nickname || '').toLowerCase().includes(q) ||
        String(s.number || '').includes(q),
    );
  }, [students, query]);

  const active = students.find((s) => s.id === selectedId) || students[0];

  const updateStudent = (id, patch) => {
    onChange(students.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !active) return;
    setError('');
    setUploading(true);
    try {
      const webp = await compressImageToWebP(file, 900, 0.84);
      const url = await uploadMediaAsset(webp);
      const nextStudents = students.map((s) => (s.id === active.id ? { ...s, photo: url } : s));
      onChange(nextStudents);
      await onSave(nextStudents);
    } catch (err) {
      setError(err.message || 'Gagal mengunggah foto siswa.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemoveStudentPhoto = async () => {
    if (!active) return;
    const nextStudents = students.map((s) => (s.id === active.id ? { ...s, photo: '' } : s));
    onChange(nextStudents);
    await onSave(nextStudents);
  };

  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-5 items-start">
      {/* Left List of 32 Students */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari dari 32 siswa…"
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-white"
          />
        </div>

        <div className="max-h-[62vh] overflow-y-auto flex flex-col gap-1">
          {filtered.map((s) => {
            const isSelected = s.id === active?.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedId(s.id)}
                className={`w-full px-3 py-2 rounded-lg text-left flex items-center justify-between gap-2 text-xs transition cursor-pointer ${
                  isSelected
                    ? 'bg-amber-500/15 border border-amber-500/50 text-white'
                    : 'hover:bg-slate-800/70 text-slate-300 border border-transparent'
                }`}
              >
                <span className="truncate">
                  <strong className="font-mono text-amber-300 mr-2">{s.number}</strong>
                  {s.name}
                </span>
                <span className={s.photo ? 'text-emerald-400' : 'text-slate-600'}>●</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Student Editor */}
      {active && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSave();
          }}
          className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-5"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <span className="text-xs font-mono text-amber-400">ANGGOTA #{active.number} / 32</span>
              <h2 className="text-lg font-semibold text-white">{active.name}</h2>
            </div>
            <span className="text-xs text-slate-400">
              {students.filter((s) => s.photo).length} / 32 Foto Terisi
            </span>
          </div>

          <div className="grid sm:grid-cols-[180px_1fr] gap-5 items-start">
            <div className="flex flex-col gap-2">
              <div className="w-40 aspect-[3/4] rounded-lg overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-500">
                {active.photo ? (
                  <img src={active.photo} alt={active.name} className="w-full h-full object-cover" />
                ) : (
                  <span>Monogram Default</span>
                )}
              </div>

              <label className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer w-40">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? 'Memproses…' : 'Upload Foto'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              {active.photo && (
                <button
                  type="button"
                  onClick={handleRemoveStudentPhoto}
                  className="inline-flex items-center justify-center gap-1 text-xs text-rose-400 hover:text-rose-300 w-40 py-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Foto</span>
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3.5">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Nama Lengkap Resmi</label>
                <input
                  type="text"
                  required
                  value={active.name}
                  onChange={(e) => updateStudent(active.id, { name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Julukan / Panggilan</label>
                  <input
                    type="text"
                    value={active.nickname || ''}
                    onChange={(e) => updateStudent(active.id, { nickname: e.target.value })}
                    placeholder="Opsional"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">Username Instagram</label>
                  <input
                    type="text"
                    value={active.instagram || ''}
                    onChange={(e) =>
                      updateStudent(active.id, { instagram: e.target.value.replace(/^@+/, '') })
                    }
                    placeholder="tanpa @"
                    className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Hobi / Minat</label>
                <input
                  type="text"
                  value={active.hobby || ''}
                  onChange={(e) => updateStudent(active.id, { hobby: e.target.value })}
                  placeholder="Opsional"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Quote / Pesan Singkat</label>
                <textarea
                  rows={3}
                  value={active.quote || ''}
                  onChange={(e) => updateStudent(active.id, { quote: e.target.value })}
                  placeholder="Pesan atau kutipan siswa…"
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
                />
              </div>
            </div>
          </div>

          {error && <p className="text-xs text-rose-400">{error}</p>}

          <div className="pt-2 border-t border-slate-800 flex justify-end">
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Menyimpan…' : 'Simpan Data 32 Murid'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
