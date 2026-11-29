import React from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';

export default function AdminMessagesTab({ messages = [], onChange, onSave, saving }) {
  const toggleHidden = (id) => {
    onChange(messages.map((m) => (m.id === id ? { ...m, hidden: !m.hidden } : m)));
  };

  const deleteMessage = (id) => {
    onChange(messages.filter((m) => m.id !== id));
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Moderasi Pesan Anonim ({messages.length})</h2>
          <p className="text-xs text-slate-400">
            Sembunyikan atau hapus pesan spam. Klik Simpan Perubahan setelah selesai memoderasi.
          </p>
        </div>

        <button
          type="button"
          onClick={onSave}
          disabled={saving}
          className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Menyimpan…' : 'Simpan Moderasi'}
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 text-xs">
              <th className="py-2.5 pr-3">Penerima</th>
              <th className="py-2.5 px-3">Isi Pesan</th>
              <th className="py-2.5 px-3">Tema</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 pl-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {messages.map((m) => (
              <tr key={m.id} className={m.hidden ? 'opacity-50' : ''}>
                <td className="py-3 pr-3 font-medium text-amber-300 whitespace-nowrap">
                  {m.recipient}
                </td>
                <td className="py-3 px-3 text-slate-200 max-w-md">{m.body}</td>
                <td className="py-3 px-3 text-slate-400 whitespace-nowrap">{m.theme}</td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] ${
                      m.hidden
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/50'
                    }`}
                  >
                    {m.hidden ? 'Disembunyikan' : 'Tampil'}
                  </span>
                </td>
                <td className="py-3 pl-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleHidden(m.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                    >
                      {m.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{m.hidden ? 'Tampilkan' : 'Sembunyikan'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMessage(m.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-xs text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {messages.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Belum ada pesan anonim.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
