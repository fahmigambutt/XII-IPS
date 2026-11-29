import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { verifyAdminPin } from '../../services/storageService.js';

export default function AdminLogin({ onAuthenticated }) {
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await verifyAdminPin(pin);
      if (res.ok) {
        onAuthenticated?.(res.mode);
      } else {
        setError(res.error || 'PIN/Password tidak valid.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-xl p-6 shadow-xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-200 mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Web 3D</span>
        </Link>

        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-lg bg-rose-950/80 border border-rose-800/50 grid place-items-center text-amber-200">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-white">Panel Admin XII E IPS</h1>
            <p className="text-xs text-slate-400">Dashboard Ringan · Tanpa WebGL</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div>
            <label htmlFor="admin-pin-input" className="block text-xs font-medium text-slate-300 mb-1.5">
              PIN / Password Admin
            </label>
            <input
              id="admin-pin-input"
              type="password"
              required
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="Masukkan PIN admin…"
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800/50 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 rounded-lg bg-amber-600 hover:bg-amber-500 text-slate-950 font-semibold text-sm transition cursor-pointer disabled:opacity-50"
          >
            {busy ? 'Memeriksa…' : 'Masuk Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
