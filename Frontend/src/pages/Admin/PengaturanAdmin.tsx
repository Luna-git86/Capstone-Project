// Frontend/src/pages/Admin/PengaturanAdmin.tsx
import React, { useState, useEffect } from 'react';
import api from '../../services/api';

interface SystemConfig {
  telegramEnabled: boolean;
  maxRetryAttempts: number;
  reminderHoursBeforeDeadline: number;
  timeZone: string;
  cronSchedule: string;
  enabledNotificationTypes: {
    DIRECTIVE_ASSIGNED: boolean;
    TASK_ASSIGNED: boolean;
    TASK_REASSIGNED: boolean;
    TASK_SUBMITTED: boolean;
    TASK_REVISION_REQUIRED: boolean;
    TASK_VERIFIED: boolean;
    TASK_ESCALATED: boolean;
    DEADLINE_SOON: boolean;
    OVERDUE: boolean;
  };
  slaHours: {
    RENDAH: number;
    SEDANG: number;
    TINGGI: number;
    URGENT: number;
  };
}

interface RecipientsSummary {
  totalUsers: number;
  totalLinked: number;
  totalUnlinked: number;
  summaryByRole: Record<string, { total: number; linked: number }>;
  users: Array<{
    id: number;
    nama: string;
    email: string;
    role: string;
    divisi: string;
    isLinked: boolean;
  }>;
}

interface AuditLogItem {
  id: number;
  action: string;
  entityType: string;
  entityId: number;
  createdAt: string;
  details: string;
  user?: {
    id: number;
    nama: string;
    email: string;
    role: string;
  };
}

export default function PengaturanAdmin() {
  const [config, setConfig] = useState<SystemConfig | null>(null);
  const [recipients, setRecipients] = useState<RecipientsSummary | null>(null);
  const [, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'operasional' | 'penerima'>('operasional');

  // Muat data awal
  const loadData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const [configRes, recRes, auditRes] = await Promise.all([
        api.get('/config'),
        api.get('/config/recipients-summary'),
        api.get('/config/audit-logs'),
      ]);

      if (configRes.data?.config) {
        setConfig(configRes.data.config);
      }
      setRecipients(recRes.data);
      setAuditLogs(auditRes.data?.data || []);
    } catch (err: any) {
      console.error('Error load config data:', err);
      setErrorMessage(err.response?.data?.message || 'Gagal memuat pengaturan sistem.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Simpan perubahan konfigurasi
  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;

    setSaving(true);
    setSaveSuccess(null);
    setErrorMessage(null);

    try {
      const res = await api.put('/config', config);
      if (res.data?.config) {
        setConfig(res.data.config);
      }
      setSaveSuccess('Konfigurasi sistem berhasil disimpan dan diterapkan!');
      // Muat ulang audit log agar perubahan tetap tercatat di sistem
      const auditRes = await api.get('/config/audit-logs');
      setAuditLogs(auditRes.data?.data || []);
      setTimeout(() => setSaveSuccess(null), 4000);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.message || 'Gagal menyimpan konfigurasi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#134A33] mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Memuat Pengaturan Sistem RSIA...</p>
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="p-8 text-center text-red-600">
        <p>Gagal memuat konfigurasi. Silakan refresh halaman atau periksa koneksi backend.</p>
        <button
          onClick={loadData}
          className="mt-4 px-4 py-2 bg-[#134A33] text-white rounded font-medium hover:bg-[#0E3B2A]"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="rsia-page">
      {/* Header Halaman */}
      <div className="rsia-page-header">
        <div>
          <p className="rsia-eyebrow">Administrasi • Konfigurasi Sistem</p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Pengaturan Sistem &amp; Operasional
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Kelola integrasi Telegram Bot, jadwal pengingat deadline, dan keterhubungan akun pegawai.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={loadData}
            className="h-10 px-4 border border-clinical-border rounded-lg text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 transition"
          >
            Refresh Data
          </button>
          <button
            onClick={handleSaveConfig}
            disabled={saving}
            className="h-10 px-4 bg-brand-deep hover:bg-brand-deeper text-white rounded-lg text-xs font-bold shadow-xs transition disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>

      {/* Alert Notifikasi Sukses / Gagal */}
      {saveSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-sm flex items-center justify-between">
          <span>{saveSuccess}</span>
          <button onClick={() => setSaveSuccess(null)} className="text-emerald-700 font-bold">x</button>
        </div>
      )}
      {errorMessage && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-sm flex items-center justify-between">
          <span>{errorMessage}</span>
          <button onClick={() => setErrorMessage(null)} className="text-rose-700 font-bold">x</button>
        </div>
      )}

      {/* Navigasi Tab */}
      <div className="flex border-b border-clinical-border space-x-2">
        <button
          onClick={() => setActiveTab('operasional')}
          className={`py-2.5 px-4 font-bold text-xs sm:text-sm border-b-2 transition ${
            activeTab === 'operasional'
              ? 'border-brand-deep text-brand-deep'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Jadwal Pengingat
        </button>

        <button
          onClick={() => setActiveTab('penerima')}
          className={`py-2.5 px-4 font-bold text-xs sm:text-sm border-b-2 transition ${
            activeTab === 'penerima'
              ? 'border-brand-deep text-brand-deep'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Keterhubungan Akun Pegawai
        </button>
      </div>

      {/* Konten Tab 1: Jadwal Pengingat */}
      {activeTab === 'operasional' && (
        <div className="rsia-panel">
          <div className="rsia-panel-header">
            <h2 className="text-sm font-extrabold text-slate-900">Jadwal Pengingat Batas Waktu</h2>
          </div>

          <div className="p-5 sm:p-6 max-w-xl">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
              Peringatan Mendekati Batas Waktu (Jam Sebelum Deadline)
            </label>
            <div className="relative flex items-center">
              <input
                type="number"
                min="1"
                max="168"
                value={config.reminderHoursBeforeDeadline}
                onChange={(e) =>
                  setConfig({ ...config, reminderHoursBeforeDeadline: Number(e.target.value) || 24 })
                }
                className="w-full h-10 border border-clinical-border rounded-lg px-3.5 pr-14 text-sm font-semibold focus:ring-2 focus:ring-brand-deep focus:outline-none"
              />
              <span className="absolute right-3.5 text-xs text-slate-500 font-bold pointer-events-none">
                Jam
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              Peringatan tugas mendekati batas waktu akan otomatis dikirimkan ke Telegram staf pelaksana jika sisa waktu pengerjaan tinggal &le; jam ini.
            </p>
          </div>
        </div>
      )}

      {/* Konten Tab 2: Keterhubungan Akun Pegawai */}
      {activeTab === 'penerima' && recipients && (
        <div className="space-y-5">
          {/* Statistik Keterhubungan (Grid 3 Kolom Sejajar) */}
          <div className="rsia-kpi-grid-3">
            <div className="rsia-kpi-card">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Pegawai</p>
              <div className="mt-2 pt-2 border-t border-slate-100">
                <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{recipients.totalUsers}</p>
              </div>
            </div>
            <div className="rsia-kpi-card">
              <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Terhubung Telegram</p>
              <div className="mt-2 pt-2 border-t border-slate-100">
                <p className="text-3xl font-extrabold text-[#0f5c43] tabular-nums">{recipients.totalLinked}</p>
              </div>
            </div>
            <div className="rsia-kpi-card">
              <p className="text-[11px] font-bold text-rose-700 uppercase tracking-wider">Belum Terhubung</p>
              <div className="mt-2 pt-2 border-t border-slate-100">
                <p className="text-3xl font-extrabold text-rose-600 tabular-nums">{recipients.totalUnlinked}</p>
              </div>
            </div>
          </div>

          <div className="rsia-panel">
            <div className="rsia-panel-header">
              <h2 className="text-sm font-extrabold text-slate-900">Status Keterhubungan Akun Telegram Pegawai</h2>
            </div>

            {/* Matriks Per Role */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left border-collapse">
                <thead className="bg-slate-50/80 border-b border-clinical-border text-slate-500 text-[11px] uppercase font-bold tracking-wider">
                <tr>
                  <th className="px-4 py-3">Nama Pegawai</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Divisi</th>
                  <th className="px-4 py-3 text-center">Status Telegram</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {recipients.users.map((u) => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium text-gray-800">{u.nama}</td>
                    <td className="px-4 py-2.5 text-gray-600">{u.email}</td>
                    <td className="px-4 py-2.5">
                      <span className="px-2 py-0.5 rounded text-xs font-semibold bg-gray-100 text-gray-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-600">{u.divisi}</td>
                    <td className="px-4 py-2.5 text-center">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          u.isLinked
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {u.isLinked ? 'TERHUBUNG' : 'BELUM TERHUBUNG'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
