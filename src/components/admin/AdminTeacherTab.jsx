import React, { useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import { compressImageToWebP } from '../../services/imageCompressor.js';
import { uploadMediaAsset } from '../../services/storageService.js';

export default function AdminTeacherTab({ teacher, onChange, onSave, saving }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const updateField = (key, value) => {
    onChange({ ...teacher, [key]: value });
  };

  const handlePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const webpDataUrl = await compressImageToWebP(file, 960, 0.84);
      const storedUrl = await uploadMediaAsset(webpDataUrl);
      const nextTeacher = { ...teacher, photo: storedUrl };
      onChange(nextTeacher);
      await onSave(nextTeacher);
    } catch (err) {
      setError(err.message || 'Gagal memproses foto.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    const nextTeacher = { ...teacher, photo: '' };
    onChange(nextTeacher);
    await onSave(nextTeacher);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-5"
    >
      <div>
        <h2 className="text-lg font-semibold text-white">Profil Wali Kelas</h2>
        <p className="text-xs text-slate-400">
          Foto otomatis dikompres ke format WebP (maks lebar 900px) sebelum disimpan.
        </p>
      </div>

      <div className="grid md:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="flex flex-col gap-2.5">
          <div className="w-44 aspect-[3/4] rounded-lg overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center text-xs text-slate-500">
            {teacher.photo ? (
              <img src={teacher.photo} alt={teacher.name} className="w-full h-full object-cover" />
            ) : (
              <span>Belum ada foto</span>
            )}
          </div>

          <label className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-100 cursor-pointer w-44">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Mengompres…' : 'Upload Foto WebP'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>

          {teacher.photo && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              className="inline-flex items-center justify-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 w-44 py-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Foto</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-slate-300 mb-1">Nama Lengkap & Gelar</label>
              <input
                type="text"
                required
                value={teacher.name || ''}
                onChange={(e) => updateField('name', e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-300 mb-1">Jabatan / Peran</label>
              <input
                type="text"
                value={teacher.role || ''}
                onChange={(e) => updateField('role', e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Kutipan Singkat (Tampil di Monolit Room 2)</label>
            <textarea
              rows={2}
              value={teacher.quote || ''}
              onChange={(e) => updateField('quote', e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Pesan Lengkap Wali Kelas (Modal)</label>
            <textarea
              rows={5}
              value={teacher.message || ''}
              onChange={(e) => updateField('message', e.target.value)}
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
          {saving ? 'Menyimpan…' : 'Simpan Wali Kelas'}
        </button>
      </div>
    </form>
  );
}
