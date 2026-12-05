// Frontend/src/pages/Kadiv/DashboardKadiv.tsx
import { useEffect, useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Inbox,
  Layers,
  Plus,
} from 'lucide-react';
import api from '../../services/api';
import {
  getAuthDivisiNama,
  getAuthUserName,
  isKadivIT,
  isKadivPelayananMedis,
} from '../../utils/authStorage';

interface SmKadivSummary {
  by_poliklinik: Record<string, { total_visits: number; mean_daily: number }>;
  role_scope?: { divisi: string; accessible_poliklinik: string[] };
}

interface TicketItem {
  id: number;
  judul: string;
  jenisTiket?: 'TUGAS' | 'LAPORAN';
  lokasi?: string | null;
  prioritas: 'LOW' | 'MEDIUM' | 'HIGH';
  status:
    | 'MENUNGGU_TRIASE'
    | 'DIPROSES'
    | 'MENUNGGU_VALIDASI'
    | 'HOLD_ESKALASI'
    | 'SELESAI'
    | 'DITOLAK';
  deadline: string | null;
  createdAt: string;
  pembuat?: { id: number; nama: string; role: string };
  pelaksana?: { id: number; nama: string; role: string } | null;
  divisi?: { id: number; nama: string } | null;
}

interface UserProfile {
  id: number;
  nama: string;
  role: string;
  divisi?: { id: number; nama: string } | null;
}

type QueueFilter =
  | 'ALL_ACTION'
  | 'MENUNGGU_TRIASE'
  | 'DIPROSES'
  | 'MENUNGGU_VALIDASI'
  | 'HOLD_ESKALASI';

export default function DashboardKadiv() {
  const navigate = useNavigate();

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<QueueFilter>('ALL_ACTION');
  const [smKadiv, setSmKadiv] = useState<SmKadivSummary | null>(null);

  const namaKadiv = profile?.nama || getAuthUserName('Kepala Divisi');
  const namaDivisi = profile?.divisi?.nama || getAuthDivisiNama('Divisi');
  const userDivisi = profile?.divisi?.nama || getAuthDivisiNama() || '';
  const userIsKadivIT = isKadivIT('KADIV', namaDivisi);
  const canViewMedisAnalytics = isKadivPelayananMedis(userDivisi);

  const fetchDashboardData = async (isBackground = false) => {
    if (!isBackground) setLoading(true);
    try {
      const [ticketsRes, profileRes] = await Promise.all([
        api.get('/tickets'),
        api.get('/auth/me').catch(() => ({ data: null })),
      ]);

      const rawTickets: TicketItem[] = Array.isArray(ticketsRes.data)
        ? ticketsRes.data
        : ticketsRes.data?.data || [];

      setTickets(rawTickets);

      if (profileRes?.data) {
        setProfile(profileRes.data?.data || profileRes.data);
      }
    } catch (error) {
      if (!isBackground) {
        console.error('Gagal memuat data dashboard Kadiv:', error);
      }
    } finally {
      if (!isBackground) setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData(false);
    const interval = setInterval(() => fetchDashboardData(true), 12000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!canViewMedisAnalytics) {
      setSmKadiv(null);
      return;
    }
    const fetchSmSummary = async () => {
      try {
        const res = await api.get('/sm/summary');
        setSmKadiv(res.data?.data || null);
      } catch {
        // Opsional; tidak menghalangi tiket Kadiv
      }
    };
    fetchSmSummary();
  }, [canViewMedisAnalytics]);

  const kadivPoliEntries = Object.entries(smKadiv?.by_poliklinik || {});
  const kadivSmTotalVisits = kadivPoliEntries.reduce((acc, [, v]) => acc + v.total_visits, 0);
  const kadivSmMeanDaily = kadivPoliEntries.reduce((acc, [, v]) => acc + v.mean_daily, 0);

  // Filter tiket aktif saja (mengabaikan SELESAI & DITOLAK)
  const activeTickets = useMemo(() => {
    return tickets.filter((t) => t.status !== 'SELESAI' && t.status !== 'DITOLAK');
  }, [tickets]);

  // 4 Metrik KPI Utama Kadiv
  const kpi = useMemo(() => {
    const now = new Date();
    const perluTriase = activeTickets.filter((t) =>
      userIsKadivIT
        ? t.status === 'MENUNGGU_TRIASE'
        : t.status === 'MENUNGGU_TRIASE' && (t.jenisTiket === 'LAPORAN' || !t.pelaksana)
    );
    const sedangDikerjakan = activeTickets.filter((t) => t.status === 'DIPROSES');
    const menungguEvaluasi = activeTickets.filter((t) => t.status === 'MENUNGGU_VALIDASI');
    const kendalaEskalasi = activeTickets.filter((t) => t.status === 'HOLD_ESKALASI');
    const selesaiTugasCount = tickets.filter(
      (t) => t.status === 'SELESAI' && (t.jenisTiket || 'TUGAS') === 'TUGAS'
    ).length;
    const overdue = activeTickets.filter(
      (t) =>
        t.status !== 'MENUNGGU_VALIDASI' &&
        Boolean(t.deadline && new Date(t.deadline) < now)
    );

    return {
      perluTriaseCount: perluTriase.length,
      sedangDikerjakanCount: sedangDikerjakan.length,
      menungguEvaluasiCount: menungguEvaluasi.length,
      kendalaEskalasiCount: kendalaEskalasi.length,
      selesaiTugasCount,
      overdueCount: overdue.length,
      totalActionNeeded: userIsKadivIT
        ? perluTriase.length + sedangDikerjakan.length + kendalaEskalasi.length
        : perluTriase.length + menungguEvaluasi.length + kendalaEskalasi.length,
    };
  }, [activeTickets, tickets, userIsKadivIT]);

  // Daftar antrean yang butuh keputusan Kadiv
  const actionQueueTickets = useMemo(() => {
    const list = userIsKadivIT
      ? activeTickets.filter((t) =>
          ['MENUNGGU_TRIASE', 'DIPROSES', 'HOLD_ESKALASI'].includes(t.status)
        )
      : activeTickets.filter((t) => {
          if (t.status === 'MENUNGGU_TRIASE') {
            return t.jenisTiket === 'LAPORAN' || !t.pelaksana;
          }
          return ['MENUNGGU_VALIDASI', 'HOLD_ESKALASI'].includes(t.status);
        });

    if (activeFilter === 'ALL_ACTION') return list;
    return list.filter((t) => t.status === activeFilter);
  }, [activeTickets, activeFilter, userIsKadivIT]);

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'Belum ditentukan';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(dateStr));
  };

  const getStatusBadge = (item: TicketItem) => {
    switch (item.status) {
      case 'MENUNGGU_TRIASE':
        return {
          label: userIsKadivIT
            ? 'LAPORAN MASUK'
            : item.jenisTiket !== 'LAPORAN' && item.pelaksana
            ? 'BELUM DIKERJAKAN'
            : 'PERLU TRIASE',
          style: 'bg-amber-50 text-amber-700 border-amber-200',
        };
      case 'DIPROSES':
        return {
          label: 'SEDANG DIKERJAKAN',
          style: 'bg-blue-50 text-blue-700 border-blue-200',
        };
      case 'MENUNGGU_VALIDASI':
        return {
          label: 'MENUNGGU EVALUASI',
          style: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        };
      case 'HOLD_ESKALASI':
        return {
          label: 'KENDALA / ESKALASI',
          style: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      default:
        return {
          label: item.status,
          style: 'bg-slate-100 text-slate-700 border-slate-200',
        };
    }
  };

  const getPriorityBadge = (prioritas: TicketItem['prioritas']) => {
    switch (prioritas) {
      case 'HIGH':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      case 'MEDIUM':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-blue-50 text-blue-700 border-blue-200';
    }
  };

  const handleOpenTicket = (ticket: TicketItem) => {
    if (ticket.jenisTiket === 'LAPORAN') {
      navigate(`/detail-laporan/${ticket.id}`);
    } else {
      navigate(`/detail-tugas/${ticket.id}`);
    }
  };

  return (
    <div className="rsia-page">
      {/* 1. HEADER MANAJERIAL KADIV */}
      <div className="rsia-page-header">
        <div>
          <p className="rsia-eyebrow">KADIV • {namaDivisi}</p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            {userIsKadivIT
              ? 'Dashboard Kepala Divisi IT & SIMRS'
              : 'Dashboard Manajerial Kepala Divisi'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Selamat bertugas, <strong className="text-slate-700">{namaKadiv}</strong> —{' '}
            {userIsKadivIT
              ? 'Panel Pembuatan Laporan Tugas Mandiri & Penanganan Langsung Laporan IT.'
              : 'Panel Triase, Evaluasi & Tindak Lanjut Tugas Divisi.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {userIsKadivIT && (
            <button
              type="button"
              onClick={() => navigate('/menu-laporan')}
              className="h-10 px-4 bg-white hover:bg-slate-50 text-slate-700 border border-clinical-border font-bold text-xs sm:text-sm rounded-lg transition flex items-center gap-2"
            >
              <Inbox className="w-4 h-4 text-[#0f5c43]" />
              <span>Laporan Masuk IT</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/tambah-tugas')}
            className="h-10 px-4 bg-white hover:bg-slate-50 text-[#0f5c43] border border-[#0f5c43]/30 font-bold text-xs sm:text-sm rounded-lg transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{userIsKadivIT ? 'Buat Laporan Tugas Mandiri' : 'Buat Tugas'}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate(userIsKadivIT ? '/riwayat' : '/semua-tugas')}
            className="h-10 px-4 bg-[#0f5c43] hover:bg-[#0b4633] text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center gap-2"
          >
            <Layers className="w-4 h-4" />
            <span>{userIsKadivIT ? 'Riwayat Tugas Selesai' : 'Semua Tugas Divisi'}</span>
          </button>
        </div>
      </div>

      {/* Banner Akses Cepat Analitik Kunjungan Divisi (Khusus Kadiv Pelayanan Medis) */}
      {canViewMedisAnalytics && smKadiv && (
        <div className="rsia-panel p-4 sm:px-5 sm:py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-9 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="rsia-eyebrow">
                  Analitik &amp; Proyeksi Poliklinik ({userDivisi || namaDivisi})
                </span>
              </div>
              {kadivPoliEntries.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 text-xs sm:text-sm text-clinical-body">
                  <div className="sm:border-r sm:border-clinical-border sm:pr-4">
                    <span className="block text-[11px] text-slate-500">Unit Terkelola</span>
                    <strong className="font-mono text-clinical-ink">
                      {kadivPoliEntries.length} Poliklinik
                    </strong>
                  </div>
                  <div className="sm:border-r sm:border-clinical-border sm:pr-4">
                    <span className="block text-[11px] text-slate-500">Total Kunjungan Divisi</span>
                    <strong className="font-mono text-chart-forecast">
                      {kadivSmTotalVisits.toLocaleString('id-ID')} pasien
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500">Rata-Rata Harian Gabungan</span>
                    <strong className="font-mono text-clinical-ink">
                      {kadivSmMeanDaily.toLocaleString('id-ID', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      pasien/hari
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs sm:text-sm text-clinical-subtle">
                  Divisi Anda tidak membawahi unit poliklinik medis secara langsung.
                </p>
              )}
            </div>

            <div className="lg:col-span-3 flex lg:justify-end">
              <Link
                to="/analisis-kunjungan"
                className="w-full lg:w-auto px-4 py-2.5 bg-brand-deep hover:bg-brand-deeper text-white text-xs font-bold rounded-lg transition shadow-xs text-center shrink-0"
              >
                Buka Analisis Kunjungan
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* 2. EMPAT KARTU KPI KEPUTUSAN HARIAN (Grid 4 Kolom Sejajar) */}
      <div className="rsia-kpi-grid-4">
        {/* Kartu 1: Perlu Triase / Laporan Masuk IT */}
        <button
          type="button"
          onClick={() =>
            setActiveFilter((prev) =>
              prev === 'MENUNGGU_TRIASE' ? 'ALL_ACTION' : 'MENUNGGU_TRIASE'
            )
          }
          className={`rsia-kpi-card text-left cursor-pointer ${
            activeFilter === 'MENUNGGU_TRIASE'
              ? '!border-amber-400 ring-2 ring-amber-200/70'
              : ''
          }`}
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {userIsKadivIT ? 'Laporan Masuk IT' : 'Perlu Triase'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <p className="text-3xl font-extrabold text-amber-600 tabular-nums">
              {kpi.perluTriaseCount}
            </p>
            <span className="block text-[11px] text-slate-500 mt-1 truncate">
              {userIsKadivIT
                ? 'Menunggu penanganan langsung Kadiv IT'
                : 'Menunggu penunjukan staf & SLA'}
            </span>
          </div>
        </button>

        {/* Kartu 2: Sedang Dikerjakan (Kadiv IT) / Menunggu Evaluasi (Kadiv Lain) */}
        <button
          type="button"
          onClick={() =>
            setActiveFilter((prev) => {
              const target = userIsKadivIT ? 'DIPROSES' : 'MENUNGGU_VALIDASI';
              return prev === target ? 'ALL_ACTION' : target;
            })
          }
          className={`rsia-kpi-card text-left cursor-pointer ${
            activeFilter === (userIsKadivIT ? 'DIPROSES' : 'MENUNGGU_VALIDASI')
              ? '!border-indigo-400 ring-2 ring-indigo-200/70'
              : ''
          }`}
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {userIsKadivIT ? 'Sedang Dikerjakan' : 'Menunggu Evaluasi'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-indigo-200/70 text-indigo-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <p className="text-3xl font-extrabold text-indigo-600 tabular-nums">
              {userIsKadivIT ? kpi.sedangDikerjakanCount : kpi.menungguEvaluasiCount}
            </p>
            <span className="block text-[11px] text-slate-500 mt-1 truncate">
              {userIsKadivIT
                ? 'Arahan / laporan yang sedang ditangani'
                : 'Bukti pekerjaan siap ditinjau'}
            </span>
          </div>
        </button>

        {/* Kartu 3: Kendala / Eskalasi */}
        <button
          type="button"
          onClick={() =>
            setActiveFilter((prev) =>
              prev === 'HOLD_ESKALASI' ? 'ALL_ACTION' : 'HOLD_ESKALASI'
            )
          }
          className={`rsia-kpi-card text-left cursor-pointer ${
            activeFilter === 'HOLD_ESKALASI'
              ? '!border-rose-400 ring-2 ring-rose-200/70'
              : ''
          }`}
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Kendala / Eskalasi
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-600 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <p className="text-3xl font-extrabold text-rose-600 tabular-nums">
              {kpi.kendalaEskalasiCount}
            </p>
            <span className="block text-[11px] text-slate-500 mt-1 truncate">
              Butuh arahan biaya, alat, atau SLA
            </span>
          </div>
        </button>

        {/* Kartu 4: Laporan Tugas Selesai (Kadiv IT) / Tugas Terlambat (Kadiv Lain) */}
        <button
          type="button"
          onClick={() => navigate(userIsKadivIT ? '/riwayat' : '/semua-tugas')}
          className="rsia-kpi-card text-left cursor-pointer"
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              {userIsKadivIT ? 'Laporan Tugas Selesai' : 'Tugas Terlambat'}
            </span>
            {userIsKadivIT ? (
              <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/70 text-[#0f5c43] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </div>
            )}
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <p
              className={`text-3xl font-extrabold tabular-nums ${
                userIsKadivIT ? 'text-[#0f5c43]' : 'text-slate-900'
              }`}
            >
              {userIsKadivIT ? kpi.selesaiTugasCount : kpi.overdueCount}
            </p>
            <span className="block text-[11px] text-slate-500 mt-1 truncate">
              {userIsKadivIT
                ? 'Laporan tugas mandiri IT berstatus selesai'
                : 'Melewati batas waktu pengerjaan'}
            </span>
          </div>
        </button>
      </div>

      {/* 3. TABEL LEBAR PENUH: ANTREAN KEPUTUSAN KEPALA DIVISI */}
      <div className="rsia-panel">
        <div className="rsia-panel-header">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              {userIsKadivIT
                ? 'Antrean Pekerjaan & Laporan Masuk IT'
                : 'Monitoring Antrean Divisi'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {userIsKadivIT
                ? 'Rangkuman laporan masalah IT yang masuk serta arahan aktif yang siap ditangani mandiri.'
                : 'Rangkuman tiket divisi yang sedang menunggu penunjukan staf, proses evaluasi, atau respon kendala.'}
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold shrink-0 tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>{actionQueueTickets.length} Antrean</span>
          </span>
        </div>

        {/* Filter Tab Cepat */}
        <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-2">
          {(userIsKadivIT
            ? [
                { key: 'ALL_ACTION', label: `Semua Antrean (${kpi.totalActionNeeded})` },
                { key: 'MENUNGGU_TRIASE', label: `Laporan Masuk (${kpi.perluTriaseCount})` },
                { key: 'DIPROSES', label: `Sedang Dikerjakan (${kpi.sedangDikerjakanCount})` },
                { key: 'HOLD_ESKALASI', label: `Kendala / Eskalasi (${kpi.kendalaEskalasiCount})` },
              ]
            : [
                { key: 'ALL_ACTION', label: `Semua Antrean (${kpi.totalActionNeeded})` },
                { key: 'MENUNGGU_TRIASE', label: `Perlu Triase (${kpi.perluTriaseCount})` },
                { key: 'MENUNGGU_VALIDASI', label: `Menunggu Evaluasi (${kpi.menungguEvaluasiCount})` },
                { key: 'HOLD_ESKALASI', label: `Kendala / Eskalasi (${kpi.kendalaEskalasiCount})` },
              ]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveFilter(tab.key as QueueFilter)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeFilter === tab.key
                  ? 'bg-[#0f5c43] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-12 text-center space-y-2 text-slate-400 text-xs font-bold">
            <div className="w-7 h-7 border-3 border-[#0f5c43] border-t-transparent rounded-full animate-spin mx-auto" />
            <span>Memuat antrean keputusan...</span>
          </div>
        ) : actionQueueTickets.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <div className="w-11 h-11 rounded-full bg-emerald-50 text-[#0f5c43] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">Tidak Ada Antrean Tertunda</p>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Seluruh tiket yang membutuhkan triase, evaluasi, maupun tindak lanjut kendala telah ditangani.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/40">
                  <th className="py-3.5 px-5">ID & Nama Tugas</th>
                  <th className="py-3.5 px-4">Diajukan Oleh</th>
                  <th className="py-3.5 px-4">Pelaksana Saat Ini</th>
                  <th className="py-3.5 px-4">Deadline</th>
                  <th className="py-3.5 px-4">Prioritas</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {actionQueueTickets.map((item) => {
                  const statusBadge = getStatusBadge(item);
                  const isOverdue =
                    item.status !== 'MENUNGGU_VALIDASI' &&
                    Boolean(item.deadline && new Date(item.deadline) < new Date());

                  return (
                    <tr
                      key={item.id}
                      onClick={() => handleOpenTicket(item)}
                      className="hover:bg-slate-50/90 cursor-pointer transition group"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-[#0f5c43]">
                            #{item.jenisTiket === 'LAPORAN' ? 'L' : 'T'}-
                            {String(item.id).padStart(3, '0')}
                          </span>
                          <span className="font-bold text-slate-900 group-hover:text-[#0f5c43] transition">
                            {item.judul}
                          </span>
                        </div>
                        {item.lokasi && (
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Lokasi: {item.lokasi}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-slate-700">
                          {item.pembuat?.nama || '-'}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {item.pelaksana?.nama ? (
                          <span className="font-semibold text-slate-700">
                            {item.pelaksana.nama}
                          </span>
                        ) : (
                          <span className="italic font-semibold text-amber-600">
                            Belum didelegasikan
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={
                            isOverdue
                              ? 'font-bold text-rose-600'
                              : 'font-medium text-slate-600'
                          }
                        >
                          {formatDate(item.deadline)}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${getPriorityBadge(
                            item.prioritas
                          )}`}
                        >
                          {item.prioritas}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase ${statusBadge.style}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>

                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0f5c43] group-hover:underline">
                          <span>Tinjau</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}