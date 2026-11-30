import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LogOut } from 'lucide-react';
import AdminLogin from '../components/admin/AdminLogin.jsx';
import AdminTeacherTab from '../components/admin/AdminTeacherTab.jsx';
import AdminStudentsTab from '../components/admin/AdminStudentsTab.jsx';
import AdminMemoriesTab from '../components/admin/AdminMemoriesTab.jsx';
import AdminMessagesTab from '../components/admin/AdminMessagesTab.jsx';
import AdminSettingsTab from '../components/admin/AdminSettingsTab.jsx';
import {
  getStoredAdminPin,
  loadPavilionData,
  readLocalSnapshot,
  savePavilionData,
  setStoredAdminPin,
  verifyAdminPin,
} from '../services/storageService.js';

const TABS = [
  ['teacher', 'Wali Kelas'],
  ['students', '32 Murid'],
  ['memories', 'Foto Kenangan'],
  ['messages', 'Moderasi Pesan'],
  ['settings', 'Penutup & Backup'],
];

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('teacher');
  const [data, setData] = useState(() => readLocalSnapshot());
  const [syncMode, setSyncMode] = useState('local');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    document.documentElement.dataset.ready = 'true';
    const existingPin = getStoredAdminPin();
    if (!existingPin) {
      setChecking(false);
      return;
    }
    verifyAdminPin(existingPin).then((res) => {
      if (res.ok) {
        setAuthed(true);
        setSyncMode(res.mode);
      } else {
        setStoredAdminPin('');
      }
      setChecking(false);
    });
  }, []);

  useEffect(() => {
    if (!authed) return;
    loadPavilionData({ includeHidden: true }).then(({ data: loaded, mode }) => {
      setData(loaded);
      setSyncMode(mode);
    });
  }, [authed]);

  const handleSave = async (overrideData) => {
    const payload =
      overrideData && typeof overrideData === 'object' && !('nativeEvent' in overrideData)
        ? overrideData
        : data;
    setSaving(true);
    setToast('');
    try {
      const res = await savePavilionData(payload);
      setData(res.data);
      setSyncMode(res.mode);
      setToast(
        res.mode === 'cloud'
          ? 'Tersimpan ke server & database cloud.'
          : 'Tersimpan ke penyimpanan lokal browser.',
      );
      setTimeout(() => setToast(''), 4000);
    } catch (err) {
      setToast(err.message || 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-400 flex items-center justify-center text-xs">
        Memeriksa sesi admin…
      </div>
    );
  }

  if (!authed) {
    return (
      <AdminLogin
        onAuthenticated={(mode) => {
          setSyncMode(mode);
          setAuthed(true);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Clean Zero-Bloat Sidebar (Desktop) / Top Bar (Mobile) */}
      <aside className="w-full md:w-60 bg-slate-900 border-b md:border-b-0 md:border-r border-slate-800 p-4 flex flex-col gap-4 shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-sm font-bold tracking-wider text-white">XII E IPS ADMIN</h1>
            <span className="text-[11px] text-emerald-400">
              ● {syncMode === 'cloud' ? 'Cloud Database Aktif' : 'Mode LocalStorage'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setStoredAdminPin('');
              setAuthed(false);
            }}
            title="Keluar"
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 md:hidden cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex md:flex-col gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap text-left transition cursor-pointer ${
                activeTab === id
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="hidden md:flex flex-col gap-2 mt-auto pt-4 border-t border-slate-800">
          <Link
            to="/"
            className="inline-flex items-center justify-between px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-amber-300 font-medium"
          >
            <span>Kembali ke Web 3D</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => {
              setStoredAdminPin('');
              setAuthed(false);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Keluar Admin</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-5xl w-full mx-auto">
        <div className="flex items-center justify-between gap-3 mb-5 md:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-amber-300 underline"
          >
            <span>Kembali ke Web 3D ↗</span>
          </Link>
        </div>

        {toast && (
          <div
            role="status"
            className="mb-5 px-4 py-2.5 rounded-lg bg-emerald-950/70 border border-emerald-700/60 text-xs text-emerald-200"
          >
            {toast}
          </div>
        )}

        {activeTab === 'teacher' && (
          <AdminTeacherTab
            teacher={data.teacher}
            onChange={(teacher) => setData((prev) => ({ ...prev, teacher }))}
            onSave={(nextTeacher) =>
              handleSave(
                nextTeacher && typeof nextTeacher === 'object' && !('nativeEvent' in nextTeacher)
                  ? { ...data, teacher: nextTeacher }
                  : data,
              )
            }
            saving={saving}
          />
        )}

        {activeTab === 'students' && (
          <AdminStudentsTab
            students={data.students}
            onChange={(students) => setData((prev) => ({ ...prev, students }))}
            onSave={(nextStudents) =>
              handleSave(Array.isArray(nextStudents) ? { ...data, students: nextStudents } : data)
            }
            saving={saving}
          />
        )}

        {activeTab === 'memories' && (
          <AdminMemoriesTab
            memories={data.memories}
            onChange={(memories) => setData((prev) => ({ ...prev, memories }))}
            onSave={(nextMemories) =>
              handleSave(Array.isArray(nextMemories) ? { ...data, memories: nextMemories } : data)
            }
            saving={saving}
          />
        )}

        {activeTab === 'messages' && (
          <AdminMessagesTab
            messages={data.messages}
            students={data.students}
            teacherName={data.teacher?.name}
            onChange={(messages) => setData((prev) => ({ ...prev, messages }))}
            onSave={() => handleSave()}
            onSaveMessages={(messages) => {
              const next = { ...data, messages };
              setData(next);
              return handleSave(next);
            }}
            saving={saving}
          />
        )}

        {activeTab === 'settings' && (
          <AdminSettingsTab
            data={data}
            onChange={setData}
            onSave={handleSave}
            saving={saving}
          />
        )}
      </main>
    </div>
  );
}
