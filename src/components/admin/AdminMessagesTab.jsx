import React, { useMemo, useState } from 'react';
import { Check, Eye, EyeOff, Pencil, Plus, Search, Trash2, X } from 'lucide-react';

export default function AdminMessagesTab({
  messages = [],
  students = [],
  teacherName = 'Perdini Adma Sari, S.Pd.',
  onChange,
  onSave,
  onSaveMessages,
  saving,
}) {
  const [query, setQuery] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ recipient: 'Untuk Semua', body: '', theme: 'Crimson' });

  const recipientOptions = useMemo(() => {
    const base = ['Untuk Semua', teacherName, ...students.map((s) => s.name)];
    return Array.from(new Set(base.filter(Boolean)));
  }, [students, teacherName]);

  const filteredMessages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter(
      (m) =>
        String(m.body || '').toLowerCase().includes(q) ||
        String(m.recipient || '').toLowerCase().includes(q) ||
        String(m.theme || '').toLowerCase().includes(q),
    );
  }, [messages, query]);

  const startEdit = (msg) => {
    setEditingId(msg.id);
    setDraft({
      recipient: msg.recipient || 'Untuk Semua',
      body: msg.body || '',
      theme: ['Crimson', 'Gold', 'Obsidian'].includes(msg.theme) ? msg.theme : 'Crimson',
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft({ recipient: 'Untuk Semua', body: '', theme: 'Crimson' });
  };

  const commitEdit = async (id) => {
    const cleanBody = String(draft.body || '').replace(/[<>]/g, '').trim().slice(0, 350);
    if (!cleanBody) return;
    const cleanRecipient = String(draft.recipient || 'Untuk Semua').trim() || 'Untuk Semua';
    const cleanTheme = ['Crimson', 'Gold', 'Obsidian'].includes(draft.theme)
      ? draft.theme
      : 'Crimson';

    const next = messages.map((m) =>
      m.id === id
        ? { ...m, recipient: cleanRecipient, body: cleanBody, theme: cleanTheme }
        : m,
    );
    onChange(next);
    setEditingId(null);
    if (onSaveMessages) {
      await onSaveMessages(next);
    }
  };

  const addNewMessage = () => {
    const newId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const created = {
      id: newId,
      recipient: 'Untuk Semua',
      body: 'Tulis pesan baru…',
      theme: 'Crimson',
      createdAt: new Date().toISOString(),
      hidden: false,
    };
    const next = [created, ...messages];
    onChange(next);
    startEdit(created);
  };

  const toggleHidden = (id) => {
    const next = messages.map((m) => (m.id === id ? { ...m, hidden: !m.hidden } : m));
    onChange(next);
  };

  const deleteMessage = async (id) => {
    const next = messages.filter((m) => m.id !== id);
    if (editingId === id) cancelEdit();
    onChange(next);
    if (onSaveMessages) {
      await onSaveMessages(next);
    }
  };

  const deleteAllHidden = async () => {
    const next = messages.filter((m) => !m.hidden);
    onChange(next);
    if (onSaveMessages) {
      await onSaveMessages(next);
    }
  };

  const hiddenCount = messages.filter((m) => m.hidden).length;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Moderasi & Edit Pesan Anonim ({messages.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Edit kata/isi pesan, ubah penerima atau tema kartu, sembunyikan, atau hapus pesan secara penuh.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addNewMessage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Pesan</span>
          </button>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={deleteAllHidden}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-xs font-medium text-rose-200 cursor-pointer disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Tersembunyi ({hiddenCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Menyimpan…' : 'Simpan Moderasi'}
          </button>
        </div>
      </div>

      {/* Instant Search Filter for Unwanted Words / Recipients */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kata tertentu, isi pesan, atau nama penerima…"
          className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
        />
      </div>

      <div className="flex flex-col gap-3">
        {filteredMessages.map((m) => {
          const isEditing = editingId === m.id;

          if (isEditing) {
            return (
              <div
                key={m.id}
                data-editing-message={m.id}
                className="rounded-xl border border-amber-500/60 bg-slate-950 p-4 flex flex-col gap-3.5"
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Penerima Pesan</label>
                    <select
                      aria-label="Edit penerima pesan"
                      value={
                        recipientOptions.includes(draft.recipient) ? draft.recipient : '__CUSTOM__'
                      }
                      onChange={(e) => {
                        if (e.target.value !== '__CUSTOM__') {
                          setDraft((d) => ({ ...d, recipient: e.target.value }));
                        }
                      }}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white"
                    >
                      {recipientOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      {!recipientOptions.includes(draft.recipient) && (
                        <option value="__CUSTOM__">{draft.recipient}</option>
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Tema Kartu 3D</label>
                    <select
                      aria-label="Edit tema kartu"
                      value={draft.theme}
                      onChange={(e) => setDraft((d) => ({ ...d, theme: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white"
                    >
                      <option value="Crimson">Crimson</option>
                      <option value="Gold">Gold</option>
                      <option value="Obsidian">Obsidian</option>
                    </select>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-slate-300">Isi Pesan Anonim</label>
                    <span className="text-[11px] font-mono text-slate-400">
                      {draft.body.length} / 350
                    </span>
                  </div>
                  <textarea
                    aria-label="Edit isi pesan"
                    rows={3}
                    maxLength={350}
                    value={draft.body}
                    onChange={(e) => setDraft((d) => ({ ...d, body: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={cancelEdit}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Batal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => commitEdit(m.id)}
                    disabled={saving || !draft.body.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Simpan Edit</span>
                  </button>
                </div>
              </div>
            );
          }

          return (
            <div
              key={m.id}
              data-admin-message-row={m.id}
              className={`rounded-xl border border-slate-800 bg-slate-950/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 transition ${
                m.hidden ? 'opacity-55' : ''
              }`}
            >
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-amber-300">Untuk: {m.recipient}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-400">{m.theme}</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] ${
                      m.hidden
                        ? 'bg-slate-800 text-slate-400'
                        : 'bg-emerald-950/70 text-emerald-300 border border-emerald-800/50'
                    }`}
                  >
                    {m.hidden ? 'Disembunyikan' : 'Tampil'}
                  </span>
                </div>
                <p className="text-sm text-slate-100 break-words">“{m.body}”</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startEdit(m)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-xs text-amber-200 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleHidden(m.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  {m.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{m.hidden ? 'Tampilkan' : 'Sembunyikan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteMessage(m.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-950/70 hover:bg-rose-900 text-xs text-rose-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          );
        })}

        {filteredMessages.length === 0 && (
          <div className="py-8 text-center text-xs sm:text-sm text-slate-500">
            {query ? 'Tidak ada pesan yang cocok dengan pencarian.' : 'Belum ada pesan anonim.'}
          </div>
        )}
      </div>
    </div>
  );
}
