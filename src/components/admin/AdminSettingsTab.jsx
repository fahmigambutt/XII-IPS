import React, { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import {
  getStoredAdminPin,
  normalizePavilionData,
  updateAdminPin,
  uploadMediaAsset,
} from '../../services/storageService.js';

export default function AdminSettingsTab({ data, onChange, onSave, saving }) {
  const [newPin, setNewPin] = useState('');
  const [pinNotice, setPinNotice] = useState('');
  const [uploadingAudio, setUploadingAudio] = useState(false);

  const epilogueText = (data.closing?.epilogueLines || []).join('\n');

  const handleAudioUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setPinNotice('Ukuran audio maksimal 2 MB agar pemuatan tetap ringan.');
      return;
    }
    setUploadingAudio(true);
    try {
      const url = await uploadMediaAsset(file);
      onChange({
        ...data,
        meta: { ...data.meta, audioUrl: url },
      });
    } finally {
      setUploadingAudio(false);
      e.target.value = '';
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `xii-e-ips-crimson-pavilion-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const normalized = normalizePavilionData(parsed);
      onChange(normalized);
      setPinNotice('Backup JSON dimuat ke form. Klik "Simpan Pengaturan" untuk menerapkannya.');
    } catch {
      setPinNotice('Berkas JSON tidak valid.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePinChange = async (e) => {
    e.preventDefault();
    try {
      await updateAdminPin(getStoredAdminPin(), newPin);
      setNewPin('');
      setPinNotice('PIN Admin berhasil diperbarui.');
    } catch (err) {
      setPinNotice(err.message || 'Gagal memperbarui PIN.');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
        className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-4"
      >
        <h2 className="text-lg font-semibold text-white">Identitas, Epilog Penutup & Audio</h2>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Nama Kelas</label>
            <input
              type="text"
              value={data.meta?.className || ''}
              onChange={(e) =>
                onChange({ ...data, meta: { ...data.meta, className: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Subjudul Pavilion</label>
            <input
              type="text"
              value={data.meta?.pavilionTitle || ''}
              onChange={(e) =>
                onChange({ ...data, meta: { ...data.meta, pavilionTitle: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-300 mb-1">Angkatan / Kredit</label>
            <input
              type="text"
              value={data.closing?.credits || ''}
              onChange={(e) =>
                onChange({ ...data, closing: { ...data.closing, credits: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-slate-300 mb-1">
            Baris Epilog Room 6 (Satu baris per kalimat)
          </label>
          <textarea
            rows={4}
            value={epilogueText}
            onChange={(e) =>
              onChange({
                ...data,
                closing: {
                  ...data.closing,
                  epilogueLines: e.target.value.split('\n').filter((line) => line.trim() !== ''),
                },
              })
            }
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-slate-300 mb-1">Kutipan Tirai Penutup</label>
            <input
              type="text"
              value={data.closing?.closingQuote || ''}
              onChange={(e) =>
                onChange({ ...data, closing: { ...data.closing, closingQuote: e.target.value } })
              }
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-300 mb-1">Link / Upload Backsound MP3 (Opsional)</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={data.meta?.audioUrl || ''}
                onChange={(e) =>
                  onChange({ ...data, meta: { ...data.meta, audioUrl: e.target.value } })
                }
                placeholder="Kosong = synth pad bawaan"
                className="flex-1 px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploadingAudio ? 'Upload…' : 'MP3'}</span>
                <input type="file" accept="audio/mpeg,audio/mp3,audio/ogg" onChange={handleAudioUpload} className="hidden" />
              </label>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Menyimpan…' : 'Simpan Pengaturan'}
          </button>
        </div>
      </form>

      {/* Backup JSON & PIN Section */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">Backup & Restore Data JSON</h3>
            <p className="text-xs text-slate-400 mt-1">
              Simpan cadangan seluruh profil wali kelas, 32 siswa, foto kenangan, dan pesan anonim ke satu berkas JSON.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Data JSON</span>
            </button>

            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import Data JSON</span>
              <input type="file" accept="application/json,.json" onChange={handleImport} className="hidden" />
            </label>
          </div>
        </div>

        <form onSubmit={handlePinChange} className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-3">
          <h3 className="text-base font-semibold text-white">Ganti PIN / Password Admin</h3>
          <input
            type="password"
            minLength={4}
            maxLength={64}
            required
            value={newPin}
            onChange={(e) => setNewPin(e.target.value)}
            placeholder="PIN baru (min. 4 karakter)…"
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
          <button
            type="submit"
            className="self-start px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            Perbarui PIN
          </button>
        </form>
      </div>

      {pinNotice && (
        <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-700/40 rounded-lg px-4 py-2.5">
          {pinNotice}
        </p>
      )}
    </div>
  );
}
