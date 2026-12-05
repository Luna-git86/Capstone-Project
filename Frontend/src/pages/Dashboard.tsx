// Frontend/src/pages/Dashboard.tsx
import { useEffect, useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Search,
  ArrowRight,
  Plus,
  TrendingUp,
  Building2,
  AlertCircle,
  Layers,
  Award,
} from 'lucide-react';
import api from '../services/api';
import { getAuthUserName, getAuthRole } from '../utils/authStorage';

interface SmSummarySnippet {
  kpi_total_rs?: {
    total_visits_all_time: number;
    mean_daily_visits: number;
    annual_trends?: Record<
      string,
      { total: number; daily_mean: number; h1_actual?: number; h2_projected?: number }
    >;
    model_performance_test_2026?: {
      mae: number;
      rmse: number;
      wape_pct: number;
      mase: number;
    };
  };
}

interface Ticket {
  id: number;
  judul: string;
  jenisTiket?: 'TUGAS' | 'LAPORAN';
  lokasi?: string | null;
  deskripsi: string;
  prioritas: 'LOW' | 'MEDIUM' | 'HIGH';
  status:
    | 'MENUNGGU_TRIASE'
    | 'DIPROSES'
    | 'SELESAI'
    | 'DITOLAK'
    | 'MENUNGGU_VALIDASI'
    | 'HOLD_ESKALASI';
  deadline: string | null;
  createdAt: string;
  completedAt?: string | null;
  pembuat?: { id: number; nama: string; role: string };
  pelaksana?: { id: number; nama: string; role: string } | null;
  divisi?: { id: number; nama: string } | null;
  childTickets?: Array<{
    id: number;
    status: string;
  }>;
}

type PriorityTab = 'ALL_CRITICAL' | 'HIGH' | 'ESKALASI' | 'OVERDUE';

export default function Dashboard() {
  const navigate = useNavigate();
  const userName = getAuthUserName('Direktur RSIA');
  const userRole = getAuthRole() || 'DIREKTUR';

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [smSummary, setSmSummary] = useState<SmSummarySnippet | null>(null);

  // Filter State
  const [selectedDivisi, setSelectedDivisi] = useState<string>('SEMUA');
  const [activeTab, setActiveTab] = useState<PriorityTab>('ALL_CRITICAL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  useEffect(() => {
    const fetchTickets = async () => {
      try {
        const response = await api.get('/tickets');
        setTickets(response.data.data || response.data || []);
      } catch (error) {
        console.error('Gagal memuat data dasbor eksekutif:', error);
      } finally {
        setLoading(false);
      }
    };

    const fetchSmSummary = async () => {
      try {
        const res = await api.get('/sm/summary');
        setSmSummary(res.data?.data || null);
      } catch {
        // Ringkasan analitik bersifat tambahan
      }
    };

    fetchTickets();
    fetchSmSummary();
  }, []);

  // Sinkronkan status efektif tiket induk jika seluruh tugas turunannya sudah SELESAI
  const getEffectiveStatus = (t: Ticket): Ticket['status'] => {
    if (
      t.status === 'DIPROSES' &&
      t.childTickets &&
      t.childTickets.length > 0 &&
      t.childTickets.every((c) => c.status === 'SELESAI')
    ) {
      return 'SELESAI';
    }
    return t.status;
  };

  // Ambil daftar divisi unik secara dinamis dari data tiket
  const daftarDivisi = useMemo(() => {
    return Array.from(new Set(tickets.map((t) => t.divisi?.nama).filter(Boolean))) as string[];
  }, [tickets]);

  // Filter tiket berdasarkan divisi yang dipilih
  const ticketsByDivisi = useMemo(() => {
    return selectedDivisi === 'SEMUA'
      ? tickets
      : tickets.filter((t) => t.divisi?.nama === selectedDivisi);
  }, [tickets, selectedDivisi]);

  // Kalkulasi Metrik Utama Real-Time (Mengecualikan tiket DITOLAK dari rasio penyelesaian)
  const metrics = useMemo(() => {
    const now = new Date();

    const aktif = ticketsByDivisi.filter((t) => {
      const st = getEffectiveStatus(t);
      return st !== 'SELESAI' && st !== 'DITOLAK';
    });

    const selesai = ticketsByDivisi.filter((t) => getEffectiveStatus(t) === 'SELESAI');

    const darurat = aktif.filter((t) => t.prioritas === 'HIGH');

    const terlambat = aktif.filter((t) => Boolean(t.deadline && new Date(t.deadline) < now));

    const eskalasi = aktif.filter((t) => getEffectiveStatus(t) === 'HOLD_ESKALASI');

    const totalValid = aktif.length + selesai.length;
    const completionRate = totalValid > 0 ? Math.round((selesai.length / totalValid) * 100) : 0;

    return {
      aktif,
      selesai,
      darurat,
      terlambat,
      eskalasi,
      totalValid,
      completionRate,
    };
  }, [ticketsByDivisi]);

  // Tabel Kiri: Pencapaian Kecil (HANYA tugas SELESAI yang dibuat oleh KADIV atau DIREKTUR)
  const leadershipAchievements = useMemo(() => {
    return ticketsByDivisi
      .filter((t) => {
        const st = getEffectiveStatus(t);
        const creatorRole = t.pembuat?.role;
        return st === 'SELESAI' && (creatorRole === 'DIREKTUR' || creatorRole === 'KADIV');
      })
      .sort((a, b) => {
        const timeA = new Date(a.completedAt || a.createdAt).getTime();
        const timeB = new Date(b.completedAt || b.createdAt).getTime();
        return timeB - timeA;
      });
  }, [ticketsByDivisi]);

  // Tabel Kanan: Tugas Prioritas Tinggi (Urgensi Tinggi, Terkendala, dan Terlambat)
  const highPriorityTickets = useMemo(() => {
    const now = new Date();

    const filtered = metrics.aktif.filter((ticket) => {
      const st = getEffectiveStatus(ticket);
      const isOverdue = Boolean(ticket.deadline && new Date(ticket.deadline) < now);
      const isEscalated = st === 'HOLD_ESKALASI';
      const isHigh = ticket.prioritas === 'HIGH';

      if (activeTab === 'ALL_CRITICAL') {
        if (!isHigh && !isEscalated && !isOverdue) return false;
      } else if (activeTab === 'HIGH') {
        if (!isHigh) return false;
      } else if (activeTab === 'ESKALASI') {
        if (!isEscalated) return false;
      } else if (activeTab === 'OVERDUE') {
        if (!isOverdue) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const paddedId = String(ticket.id).padStart(3, '0');
        const matchTitle = ticket.judul.toLowerCase().includes(q);
        const matchDivisi = (ticket.divisi?.nama || '').toLowerCase().includes(q);
        const matchPelaksana = (ticket.pelaksana?.nama || '').toLowerCase().includes(q);
        const matchId = `t-${paddedId}`.includes(q) || `l-${paddedId}`.includes(q);

        if (!matchTitle && !matchDivisi && !matchPelaksana && !matchId) {
          return false;
        }
      }

      return true;
    });

    // Urutkan berdasarkan urgensi: Terkendala/Eskalasi -> Terlambat -> Urgensi Tinggi -> Terbaru
    return [...filtered].sort((a, b) => {
      const stA = getEffectiveStatus(a);
      const stB = getEffectiveStatus(b);
      if (stA === 'HOLD_ESKALASI' && stB !== 'HOLD_ESKALASI') return -1;
      if (stB === 'HOLD_ESKALASI' && stA !== 'HOLD_ESKALASI') return 1;

      const overA = a.deadline && new Date(a.deadline) < now ? 1 : 0;
      const overB = b.deadline && new Date(b.deadline) < now ? 1 : 0;
      if (overA !== overB) return overB - overA;

      const prioScore = { HIGH: 3, MEDIUM: 2, LOW: 1 };
      if (prioScore[a.prioritas] !== prioScore[b.prioritas]) {
        return prioScore[b.prioritas] - prioScore[a.prioritas];
      }

      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [metrics.aktif, activeTab, searchQuery]);

  // Tabel Bawah: Ringkasan Kinerja & Beban Kerja Lintas Divisi
  const divisiPerformance = useMemo(() => {
    const now = new Date();
    const map = new Map<
      string,
      {
        nama: string;
        aktif: number;
        selesai: number;
        terlambat: number;
        eskalasi: number;
        rate: number;
      }
    >();

    tickets.forEach((t) => {
      const divName = t.divisi?.nama || 'Belum Terpetakan';
      const st = getEffectiveStatus(t);
      if (st === 'DITOLAK') return;

      if (!map.has(divName)) {
        map.set(divName, {
          nama: divName,
          aktif: 0,
          selesai: 0,
          terlambat: 0,
          eskalasi: 0,
          rate: 0,
        });
      }

      const row = map.get(divName)!;
      if (st === 'SELESAI') {
        row.selesai += 1;
      } else {
        row.aktif += 1;
        if (st === 'HOLD_ESKALASI') row.eskalasi += 1;
        if (t.deadline && new Date(t.deadline) < now) row.terlambat += 1;
      }
    });

    return Array.from(map.values())
      .map((item) => {
        const total = item.aktif + item.selesai;
        return {
          ...item,
          rate: total > 0 ? Math.round((item.selesai / total) * 100) : 0,
        };
      })
      .sort((a, b) => b.terlambat - a.terlambat || b.aktif - a.aktif);
  }, [tickets]);

  const getPriorityBadge = (prioritas: Ticket['prioritas']) => {
    switch (prioritas) {
      case 'HIGH':
        return {
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          label: 'Tinggi',
        };
      case 'MEDIUM':
        return {
          badge: 'bg-amber-50 text-amber-800 border-amber-200',
          label: 'Sedang',
        };
      default:
        return {
          badge: 'bg-blue-50 text-blue-700 border-blue-200',
          label: 'Rendah',
        };
    }
  };

  const getStatusBadge = (status: Ticket['status'], jenisTiket?: Ticket['jenisTiket']) => {
    switch (status) {
      case 'MENUNGGU_TRIASE':
        return {
          label: jenisTiket === 'LAPORAN' ? 'Menunggu Triase' : 'Belum Dikerjakan',
          style: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'DIPROSES':
        return {
          label: jenisTiket === 'LAPORAN' ? 'Diproses' : 'Sedang Dikerjakan',
          style: 'bg-blue-50 text-blue-800 border-blue-200',
        };
      case 'MENUNGGU_VALIDASI':
        return {
          label: 'Menunggu Validasi',
          style: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        };
      case 'HOLD_ESKALASI':
        return {
          label: 'Terkendala',
          style: 'bg-rose-50 text-rose-700 border-rose-200',
        };
      default:
        return {
          label: status.replace('_', ' '),
          style: 'bg-slate-50 text-slate-700 border-slate-200',
        };
    }
  };

  const formatDeadline = (iso: string | null): { formatted: string; isPast: boolean } => {
    if (!iso) return { formatted: 'Tanpa SLA', isPast: false };
    const d = new Date(iso);
    const isPast = d < new Date();
    const formatted = new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
    return { formatted, isPast };
  };

  const handleOpenTicket = (ticket: Ticket) => {
    if (ticket.jenisTiket === 'LAPORAN') {
      navigate(`/detail-laporan/${ticket.id}`);
    } else {
      navigate(`/detail-tugas/${ticket.id}`);
    }
  };

  return (
    <div className="rsia-page">
      {/* 1. HEADER EKSEKUTIF DIREKTUR (Grid 12 Kolom: 8 Info + 4 Aksi) */}
      <section className="bg-brand-deep text-white rounded-2xl border border-brand-deeper shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6 items-center">
          <div className="lg:col-span-8 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-mint">
              Direksi (Seluruh Divisi) • {userRole} RSIA
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
              {getGreeting()}, {userName}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
              Terdapat{' '}
              <span className="font-bold text-white underline decoration-brand-orange underline-offset-4">
                {metrics.aktif.length} tiket aktif
              </span>{' '}
              dan{' '}
              <span className="font-bold text-amber-200">
                {metrics.eskalasi.length} tugas terkendala
              </span>{' '}
              dalam pengawasan operasional rumah sakit hari ini.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/tambah-tugas')}
              className="flex-1 sm:flex-none h-10 px-4 bg-brand-orange hover:bg-[#e06934] text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Terbitkan Arahan</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/semua-tugas')}
              className="flex-1 sm:flex-none h-10 px-4 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm rounded-lg border border-white/20 transition flex items-center justify-center gap-2"
            >
              <span>Semua Tugas RS</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. EMPAT KARTU KPI EKSEKUTIF (4 Kolom Sejajar Grid 12) */}
      <section className="rsia-kpi-grid-4">
        {/* Tugas Aktif */}
        <div className="rsia-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tugas Aktif
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-200/70 text-blue-700 flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-blue-700 tracking-tight tabular-nums">
              {metrics.aktif.length}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Sedang berjalan di RS
            </p>
          </div>
        </div>

        {/* Tugas Selesai */}
        <div className="rsia-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Tugas Selesai
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200/70 text-[#0f5c43] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-[#0f5c43] tracking-tight tabular-nums">
              {metrics.selesai.length}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              {metrics.totalValid > 0
                ? `Tuntas ${metrics.completionRate}% dari ${metrics.totalValid} tiket valid`
                : 'Belum ada data'}
            </p>
          </div>
        </div>

        {/* Prioritas Tinggi */}
        <button
          type="button"
          onClick={() => setActiveTab('HIGH')}
          className="rsia-kpi-card text-left cursor-pointer"
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Prioritas Tinggi
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/70 text-[#f47a45] flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-extrabold text-[#f47a45] tracking-tight tabular-nums">
                {metrics.darurat.length}
              </p>
              {metrics.darurat.length > 0 && (
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded uppercase">
                  Penting
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Butuh perhatian segera
            </p>
          </div>
        </button>

        {/* Terlambat SLA */}
        <button
          type="button"
          onClick={() => setActiveTab('OVERDUE')}
          className="rsia-kpi-card text-left cursor-pointer"
        >
          <div className="flex items-center justify-between w-full gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Terlambat (SLA)
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 w-full">
            <div className="flex items-baseline gap-2">
              <p className="text-3xl font-extrabold text-rose-600 tracking-tight tabular-nums">
                {metrics.terlambat.length}
              </p>
              {metrics.terlambat.length > 0 && (
                <span className="text-[10px] font-bold text-rose-800 bg-rose-100 px-1.5 py-0.5 rounded uppercase">
                  SLA Breach
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Melebihi batas waktu
            </p>
          </div>
        </button>
      </section>

      {/* 3. BANNER AKSES CEPAT ANALITIK KUNJUNGAN PASIEN RAWAT JALAN */}
      {smSummary?.kpi_total_rs && (
        <section className="rsia-panel p-4 sm:px-5 sm:py-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-9 space-y-1.5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0f5c43] shrink-0" />
                <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                  Proyeksi Kunjungan Pasien Rawat Jalan (Scientific Method)
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-4 pt-1 text-xs text-slate-600">
                <div className="sm:border-r sm:border-clinical-border sm:pr-4">
                  <span className="block text-[11px] text-slate-500">Total Rekam Kunjungan</span>
                  <strong className="font-mono text-slate-900 text-sm tabular-nums">
                    {smSummary.kpi_total_rs.total_visits_all_time.toLocaleString('id-ID')} pasien
                  </strong>
                </div>
                <div className="sm:border-r sm:border-clinical-border sm:pr-4">
                  <span className="block text-[11px] text-slate-500">Rata-rata Harian</span>
                  <strong className="font-mono text-[#0f5c43] text-sm tabular-nums">
                    {smSummary.kpi_total_rs.mean_daily_visits.toLocaleString('id-ID', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}{' '}
                    pasien/hari
                  </strong>
                </div>
                {smSummary.kpi_total_rs.annual_trends?.['2026_full_est'] && (
                  <div>
                    <span className="block text-[11px] text-slate-500">Target Proyeksi 2026</span>
                    <strong className="font-mono text-[#f47a45] text-sm tabular-nums">
                      {smSummary.kpi_total_rs.annual_trends[
                        '2026_full_est'
                      ].total.toLocaleString('id-ID')}{' '}
                      pasien
                    </strong>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-3 flex lg:justify-end">
              <Link
                to="/analisis-kunjungan"
                className="w-full lg:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0f5c43] hover:bg-[#0c4935] text-white text-xs font-bold rounded-lg transition-colors shadow-xs shrink-0"
              >
                <span>Buka Analisis Kunjungan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 4. GRID 12 KOLOM: PENCAPAIAN PIMPINAN (4 KOLOM) & TUGAS PRIORITAS TINGGI (8 KOLOM) */}
      <section className="rsia-grid">
        {/* KOLOM KIRI (4/12): TABEL KECIL PENCAPAIAN ARAHAN KADIV & DIREKTUR */}
        <div className="lg:col-span-4 rsia-panel flex flex-col">
          <div className="rsia-panel-header flex-col items-stretch">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <Award className="w-4 h-4 text-[#0f5c43]" />
                <span>Pencapaian Pimpinan</span>
              </h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-[#0f5c43] border border-emerald-200 tabular-nums">
                {leadershipAchievements.length}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Tugas selesai yang dibuat oleh Direktur dan Kepala Divisi.
            </p>
          </div>

          {loading ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-7 h-7 border-3 border-[#0f5c43] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-400">Memuat pencapaian...</p>
            </div>
          ) : leadershipAchievements.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-1.5">
              <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-600">Belum Ada Tugas Tuntas</p>
              <p className="text-[11px] text-slate-400">
                Arahan Direktur atau Kadiv yang selesai akan tercatat di sini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                    <th className="py-2.5 px-4">Tugas Selesai</th>
                    <th className="py-2.5 px-4 text-right">Pembuat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {leadershipAchievements.slice(0, 7).map((item) => {
                    const prefix = item.jenisTiket === 'LAPORAN' ? 'L' : 'T';
                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleOpenTicket(item)}
                        className="hover:bg-slate-50/90 cursor-pointer transition group"
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono text-[11px] font-extrabold text-[#0f5c43]">
                              #{prefix}-{String(item.id).padStart(3, '0')}
                            </span>
                            <span className="font-bold text-slate-800 group-hover:text-[#0f5c43] transition line-clamp-1">
                              {item.judul}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            {item.divisi?.nama || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap align-top">
                          <span className="block font-semibold text-slate-700 text-[11px]">
                            {item.pembuat?.nama || '-'}
                          </span>
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-emerald-50 text-[#0f5c43] text-[9px] font-extrabold uppercase">
                            {item.pembuat?.role}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 text-[11px] text-slate-500 flex items-center justify-between">
            <span>
              Menampilkan {Math.min(leadershipAchievements.length, 7)} dari{' '}
              <strong className="text-slate-700">{leadershipAchievements.length}</strong> tuntas
            </span>
            <button
              type="button"
              onClick={() => navigate('/semua-tugas')}
              className="font-bold text-[#0f5c43] hover:underline"
            >
              Semua →
            </button>
          </div>
        </div>

        {/* KOLOM KANAN (8/12): TABEL TUGAS PRIORITAS TINGGI (URGENSI TINGGI, TERKENDALA, TERLAMBAT) */}
        <div className="lg:col-span-8 rsia-panel flex flex-col">
          <div className="rsia-panel-header">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#f47a45]" />
                <span>Tugas Prioritas Tinggi</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 tabular-nums">
                  {highPriorityTickets.length}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar tugas dengan urgensi tinggi, status terkendala, dan melewati batas waktu.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {/* Filter Divisi */}
              <div className="flex items-center gap-1.5 bg-slate-50 px-2.5 py-1.5 rounded-xl border border-slate-200">
                <Building2 className="w-3.5 h-3.5 text-[#0f5c43] shrink-0" />
                <select
                  value={selectedDivisi}
                  onChange={(e) => setSelectedDivisi(e.target.value)}
                  className="bg-transparent text-xs font-bold text-slate-800 focus:outline-none cursor-pointer pr-1"
                >
                  <option value="SEMUA">Semua Divisi</option>
                  {daftarDivisi.map((div) => (
                    <option key={div} value={div}>
                      {div}
                    </option>
                  ))}
                </select>
              </div>

              {/* Input Pencarian */}
              <div className="relative w-full sm:w-48">
                <input
                  type="text"
                  placeholder="Cari tiket, divisi..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-8 pr-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f5c43] focus:bg-white transition"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>

          {/* Tab Filter Cepat */}
          <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-100 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('ALL_CRITICAL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'ALL_CRITICAL'
                  ? 'bg-[#0f5c43] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Semua Prioritas
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('HIGH')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'HIGH'
                  ? 'bg-[#f47a45] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Urgensi Tinggi ({metrics.darurat.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ESKALASI')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
                activeTab === 'ESKALASI'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-white text-rose-700 border border-rose-200 hover:bg-rose-50'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5" />
              <span>Terkendala ({metrics.eskalasi.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('OVERDUE')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                activeTab === 'OVERDUE'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              Terlambat ({metrics.terlambat.length})
            </button>
          </div>

          {loading ? (
            <div className="py-12 text-center space-y-2">
              <div className="w-8 h-8 border-3 border-[#0f5c43] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-bold text-slate-400">Memuat tugas prioritas...</p>
            </div>
          ) : highPriorityTickets.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2">
              <div className="w-11 h-11 bg-emerald-50 text-[#0f5c43] rounded-2xl flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">Tidak Ada Tugas Mendesak</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Tidak ada tugas dengan urgensi tinggi, kendala, maupun keterlambatan pada filter ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/40">
                    <th className="py-3 px-5">Tiket & Judul</th>
                    <th className="py-3 px-3">Divisi</th>
                    <th className="py-3 px-3">Batas Waktu</th>
                    <th className="py-3 px-3">Urgensi</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {highPriorityTickets.slice(0, 7).map((ticket) => {
                    const st = getEffectiveStatus(ticket);
                    const statusBadge = getStatusBadge(st, ticket.jenisTiket);
                    const prioBadge = getPriorityBadge(ticket.prioritas);
                    const dl = formatDeadline(ticket.deadline);
                    const prefix = ticket.jenisTiket === 'LAPORAN' ? 'L' : 'T';

                    return (
                      <tr
                        key={ticket.id}
                        onClick={() => handleOpenTicket(ticket)}
                        className="hover:bg-slate-50/90 cursor-pointer transition group"
                      >
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-extrabold text-[#0f5c43]">
                              #{prefix}-{String(ticket.id).padStart(3, '0')}
                            </span>
                            <span className="font-bold text-slate-900 group-hover:text-[#0f5c43] transition line-clamp-1">
                              {ticket.judul}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                            Pelaksana: {ticket.pelaksana?.nama || 'Belum ditunjuk'}
                          </p>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700">
                          {ticket.divisi?.nama || '-'}
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={
                              dl.isPast
                                ? 'font-bold text-rose-600'
                                : 'font-medium text-slate-600'
                            }
                          >
                            {dl.formatted}
                          </span>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase ${prioBadge.badge}`}
                          >
                            {prioBadge.label}
                          </span>
                        </td>

                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full border text-[10px] font-extrabold uppercase ${statusBadge.style}`}
                          >
                            {statusBadge.label}
                          </span>
                        </td>

                        <td className="py-3 px-5 text-right whitespace-nowrap">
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

          {/* Footer Tabel */}
          <div className="px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">
              Menampilkan {Math.min(highPriorityTickets.length, 7)} dari{' '}
              <strong className="text-slate-700">{highPriorityTickets.length}</strong> tugas
              prioritas.
            </span>
            <button
              type="button"
              onClick={() => navigate('/semua-tugas')}
              className="inline-flex items-center gap-1.5 font-bold text-[#0f5c43] hover:underline self-start sm:self-auto"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Lihat Seluruh {metrics.aktif.length} Tiket Aktif RS</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* 5. BAGIAN BAWAH: RINGKASAN KINERJA & BEBAN KERJA LINTAS DIVISI */}
      <section className="rsia-panel">
        <div className="rsia-panel-header">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0f5c43]" />
              <span>Kinerja &amp; Beban Kerja Lintas Divisi</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik salah satu divisi untuk memfilter daftar pencapaian pimpinan dan tugas prioritas tinggi di atas.
            </p>
          </div>
          {selectedDivisi !== 'SEMUA' && (
            <button
              type="button"
              onClick={() => setSelectedDivisi('SEMUA')}
              className="text-xs font-bold text-[#0f5c43] bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg transition self-start sm:self-auto"
            >
              Reset Filter: {selectedDivisi} ×
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider bg-slate-50/50">
                <th className="py-3 px-6">Unit / Divisi</th>
                <th className="py-3 px-4 text-center">Aktif</th>
                <th className="py-3 px-4 text-center">Selesai</th>
                <th className="py-3 px-4 text-center">Terkendala</th>
                <th className="py-3 px-4 text-center">Terlambat SLA</th>
                <th className="py-3 px-6 w-48">Tingkat Tuntas</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {divisiPerformance.map((div) => {
                const isSelected = selectedDivisi === div.nama;
                return (
                  <tr
                    key={div.nama}
                    onClick={() =>
                      setSelectedDivisi((prev) => (prev === div.nama ? 'SEMUA' : div.nama))
                    }
                    className={`cursor-pointer transition ${
                      isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50/80'
                    }`}
                  >
                    <td className="py-3.5 px-6 font-bold text-slate-800">{div.nama}</td>
                    <td className="py-3.5 px-4 text-center font-extrabold text-blue-600">
                      {div.aktif}
                    </td>
                    <td className="py-3.5 px-4 text-center font-extrabold text-[#0f5c43]">
                      {div.selesai}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {div.eskalasi > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-extrabold">
                          {div.eskalasi}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      {div.terlambat > 0 ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-extrabold">
                          {div.terlambat}
                        </span>
                      ) : (
                        <span className="text-slate-400">0</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#0f5c43] rounded-full transition-all"
                            style={{ width: `${div.rate}%` }}
                          />
                        </div>
                        <span className="font-mono font-bold text-slate-700 w-9 text-right">
                          {div.rate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}