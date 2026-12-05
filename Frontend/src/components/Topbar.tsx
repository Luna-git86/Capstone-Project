import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu, RefreshCw, Send, Unlink } from 'lucide-react';
import api from '../services/api';
import { getAuthRole, isTelegramLinked } from '../utils/authStorage';
import NotificationBell from './NotificationBell';

interface TopbarProps {
  onToggleSidebar?: () => void;
  fullWidth?: boolean;
}

const ROUTE_TITLES: Array<{ prefix: string; label: string }> = [
  { prefix: '/dashboard-admin', label: 'Manajemen Akun & RBAC' },
  { prefix: '/monitoring-notifikasi', label: 'Log Notifikasi Telegram' },
  { prefix: '/pengaturan-admin', label: 'Pengaturan Sistem' },
  { prefix: '/dashboard-kadiv', label: 'Beranda Kepala Divisi' },
  { prefix: '/dashboard-koordinator', label: 'Beranda Koordinator' },
  { prefix: '/dashboard-staff', label: 'Beranda Operasional Staf' },
  { prefix: '/dashboard-penguji', label: 'Simulasi & Pengujian UAT' },
  { prefix: '/dashboard', label: 'Beranda Eksekutif' },
  { prefix: '/semua-tugas', label: 'Daftar Tugas Aktif' },
  { prefix: '/daftar-semua-tugas', label: 'Seluruh Tugas' },
  { prefix: '/tambah-tugas', label: 'Buat Tugas Baru' },
  { prefix: '/laporkan-masalah', label: 'Laporkan Masalah' },
  { prefix: '/menu-laporan', label: 'Laporan Masuk Divisi' },
  { prefix: '/riwayat-laporan', label: 'Riwayat Laporan' },
  { prefix: '/riwayat', label: 'Riwayat Tugas Selesai' },
  { prefix: '/dokumen-sop', label: 'Dokumen & Panduan SOP' },
  { prefix: '/laporan-sla', label: 'Laporan Kinerja SLA' },
  { prefix: '/performa', label: 'Analisis Performa Divisi' },
  { prefix: '/analisis-kunjungan', label: 'Analitik Kunjungan Pasien' },
  { prefix: '/detail-tugas', label: 'Detail Penugasan' },
  { prefix: '/detail-laporan', label: 'Detail Laporan Masalah' },
];

const Topbar: React.FC<TopbarProps> = ({ onToggleSidebar, fullWidth = false }) => {
  const location = useLocation();
  const userRole = getAuthRole();
  const isPenguji = userRole === 'PENGUJI';
  const [telegramLinked, setTelegramLinked] = useState(isTelegramLinked());
  const [linking, setLinking] = useState(false);
  const [linkMessage, setLinkMessage] = useState('');

  const activeSection =
    ROUTE_TITLES.find((r) => location.pathname.startsWith(r.prefix))?.label ||
    'E-Ticketing RSIA';

  const today = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const now = new Date();
  const dayNumber = now.getDate();
  const weekdayShort = new Intl.DateTimeFormat('id-ID', { weekday: 'short' }).format(now);
  const monthYear = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(now);

  const refreshTelegramStatus = async () => {
    try {
      const response = await api.get('/auth/telegram/status');
      const linked = Boolean(response.data?.linked);
      setTelegramLinked(linked);
      sessionStorage.setItem('telegramLinked', linked ? '1' : '0');
      if (linked) {
        setLinkMessage('Telegram sudah terhubung dengan akun ini.');
      }
    } catch {
      // Status gagal dibaca tidak boleh mengganggu halaman utama.
    }
  };

  useEffect(() => {
    if (!isPenguji) {
      refreshTelegramStatus();
    }
  }, [isPenguji]);

  const handleDisconnectTelegram = async () => {
    const confirmed = window.confirm(
      'Putuskan Telegram dari akun yang sedang login? Setelah itu akun Telegram yang sama bisa dihubungkan ke akun Staf.'
    );
    if (!confirmed) return;

    setLinking(true);
    setLinkMessage('');
    try {
      await api.delete('/auth/telegram/link');
      setTelegramLinked(false);
      sessionStorage.setItem('telegramLinked', '0');
      setLinkMessage('Telegram sudah diputus. Login sebagai Staf, lalu klik Hubungkan Telegram.');
    } catch (error: any) {
      setLinkMessage(error.response?.data?.message || 'Gagal memutus tautan Telegram.');
    } finally {
      setLinking(false);
    }
  };

  const handleConnectTelegram = async () => {
    setLinking(true);
    setLinkMessage('');
    try {
      const response = await api.post('/auth/telegram/link-token');
      const link = response.data?.link;
      if (link) {
        window.open(link, '_blank', 'noopener,noreferrer');
        setLinkMessage('Buka Telegram, tekan Start, lalu klik Periksa status.');
      } else {
        setLinkMessage(response.data?.message || 'Tautan Telegram tidak tersedia.');
      }
    } catch (error: any) {
      const status = error.response?.status;
      const message = error.response?.data?.message;
      if (status === 409) {
        setTelegramLinked(true);
        sessionStorage.setItem('telegramLinked', '1');
        setLinkMessage('Akun ini sudah terhubung ke Telegram.');
      } else {
        setLinkMessage(message || 'Gagal membuat tautan Telegram. Pastikan backend dan bot berjalan.');
      }
    } finally {
      setLinking(false);
    }
  };

  return (
    <header className="h-16 shrink-0 bg-clinical-surface/95 backdrop-blur-sm border-b border-clinical-border sticky top-0 z-50 flex items-center">
      <div
        className={`${
          fullWidth ? 'w-full px-3 sm:px-6' : 'rsia-topbar-inner'
        } flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-3 min-w-0">
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Buka menu navigasi"
              className="lg:hidden w-9 h-9 rounded-lg bg-brand-deep text-white flex items-center justify-center hover:bg-brand-deeper transition shrink-0"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          )}

          {/* Blok Tanggal Terstruktur */}
          <div className="flex items-center gap-2.5 min-w-0" title={today}>
            <span className="text-2xl sm:text-[1.75rem] font-extrabold text-clinical-ink leading-none tabular-nums">
              {dayNumber}
            </span>
            <div className="min-w-0 leading-tight">
              <p className="text-[11px] font-bold text-slate-600 capitalize">{weekdayShort}</p>
              <p className="text-[11px] font-medium text-slate-400 capitalize truncate">{monthYear}</p>
            </div>
          </div>

          {/* Pembatas Grid Vertikal + Konteks Modul Aktif */}
          <div className="hidden md:flex items-center gap-2.5 border-l border-clinical-border pl-3.5 min-w-0">
            <span className="text-xs font-bold text-slate-700 truncate">{activeSection}</span>
          </div>

          {linkMessage && (
            <p
              className="hidden xl:block text-[11px] text-slate-500 max-w-xs truncate border-l border-clinical-border pl-3"
              title={linkMessage}
            >
              {linkMessage}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {!isPenguji &&
            (telegramLinked ? (
              <div className="hidden sm:flex items-center gap-2">
                <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-blue-50 border border-blue-200/80 text-blue-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600" aria-hidden="true" />
                  Telegram Terhubung
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectTelegram}
                  disabled={linking}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-rose-50 border border-rose-200/80 text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition-colors"
                >
                  <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
                  {linking ? 'Memutus...' : 'Putuskan'}
                </button>
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnectTelegram}
                  disabled={linking}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold rounded-lg bg-brand-deep hover:bg-brand-deeper disabled:bg-slate-300 text-white transition-colors"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  {linking ? 'Menyiapkan...' : 'Hubungkan Telegram'}
                </button>
                <button
                  type="button"
                  onClick={refreshTelegramStatus}
                  className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold rounded-lg bg-white border border-clinical-border text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Cek Status
                </button>
              </div>
            ))}
          {/* Tombol Notifikasi Akun Interaktif & Dinamis */}
          <NotificationBell />
        </div>
      </div>
    </header>
  );
};

export default Topbar;
