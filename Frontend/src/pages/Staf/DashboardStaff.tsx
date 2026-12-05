// Frontend/src/pages/Staf/DashboardStaff.tsx
import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { getAuthUserName, getAuthRole, getAuthDivisiNama, getAuthUserId } from '../../utils/authStorage';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';


interface Ticket {
  id: number;
  judul: string;
  lokasi?: string | null;
  deskripsi: string;
  prioritas: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'MENUNGGU_TRIASE' | 'DIPROSES' | 'MENUNGGU_VALIDASI' | 'HOLD_ESKALASI' | 'SELESAI' | 'DITOLAK';
  deadline: string | null;
  pelaksanaId?: number | null;
  pelaksana?: { id: number; nama: string };
  divisi?: { nama: string };
  pembuat?: { nama: string };
  fotoInstruksi?: string | null;
}

export default function DashboardStaff() {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterPrioritas, setFilterPrioritas] = useState<'ALL' | 'HIGH' | 'MENUNGGU_TRIASE' | 'DIPROSES'>('ALL');
  const [loading, setLoading] = useState<boolean>(true);
  const [startingTaskId, setStartingTaskId] = useState<number | null>(null);

  const userName = getAuthUserName('Rekan Staf');
  const userRole = getAuthRole() || 'STAF';
  const userDivisi = getAuthDivisiNama() || 'Operasional RS';
  const currentUserId = Number(getAuthUserId() || 0);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 4 && hour < 11) return 'Selamat Pagi';
    if (hour >= 11 && hour < 15) return 'Selamat Siang';
    if (hour >= 15 && hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const fetchTickets = async () => {
    try {
      setLoading(true);
      const response = await api.get('/tickets?jenis=TUGAS');
      setTickets(response.data.data || response.data || []);
    } catch (error) {
      console.error('Gagal mengambil daftar tugas staf:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const myTickets = useMemo(
    () =>
      tickets.filter(
        (t) =>
          currentUserId > 0 &&
          (Number(t.pelaksanaId) === currentUserId || Number(t.pelaksana?.id) === currentUserId)
      ),
    [tickets, currentUserId]
  );

  const tugasAktif = useMemo(
    () =>
      myTickets.filter(
        (t) =>
          t.status !== 'SELESAI' &&
          t.status !== 'DITOLAK' &&
          t.status !== 'MENUNGGU_VALIDASI'
      ),
    [myTickets]
  );

  const tugasSelesai = useMemo(
    () => myTickets.filter((t) => t.status === 'SELESAI'),
    [myTickets]
  );

  const tugasPrioritasAtauTerlambat = useMemo(() => {
    const now = new Date();
    return tugasAktif.filter(
      (t) =>
        t.prioritas === 'HIGH' ||
        Boolean(t.deadline && new Date(t.deadline) < now)
    );
  }, [tugasAktif]);

  const filteredList = useMemo(() => {
    return tugasAktif.filter((t) => {
      const matchSearch =
        t.judul.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.lokasi && t.lokasi.toLowerCase().includes(searchQuery.toLowerCase())) ||
        `t-${t.id}`.includes(searchQuery.toLowerCase());

      if (!matchSearch) return false;
      if (filterPrioritas === 'HIGH') {
        return (
          t.prioritas === 'HIGH' ||
          Boolean(t.deadline && new Date(t.deadline) < new Date())
        );
      }
      if (filterPrioritas === 'MENUNGGU_TRIASE') return t.status === 'MENUNGGU_TRIASE';
      if (filterPrioritas === 'DIPROSES') return t.status === 'DIPROSES';
      return true;
    });
  }, [tugasAktif, searchQuery, filterPrioritas]);

  const getPriorityStyle = (prioritas: string) => {
    switch (prioritas) {
      case 'HIGH':
        return {
          badge: 'bg-rose-50 text-rose-700 border-rose-200',
          label: 'Mendesak / High',
          bar: 'bg-rose-500',
        };
      case 'MEDIUM':
        return {
          badge: 'bg-brand-orange-soft text-brand-orange border-brand-orange/30',
          label: 'Penting / Med',
          bar: 'bg-brand-orange',
        };
      default:
        return {
          badge: 'bg-blue-50 text-blue-700 border-blue-200',
          label: 'Normal / Low',
          bar: 'bg-blue-500',
        };
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'DIPROSES':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'MENUNGGU_VALIDASI':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'HOLD_ESKALASI':
        return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
        return 'bg-amber-50 text-amber-800 border-amber-200';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'MENUNGGU_TRIASE':
        return 'Belum Dikerjakan';
      case 'DIPROSES':
        return 'Sedang Dikerjakan';
      case 'MENUNGGU_VALIDASI':
        return 'Menunggu Validasi';
      case 'HOLD_ESKALASI':
        return 'Ada Kendala';
      default:
        return status.replace('_', ' ');
    }
  };

  const handleKerjakanTugas = async (e: React.MouseEvent, ticketId: number) => {
    e.stopPropagation();
    setStartingTaskId(ticketId);
    try {
      await api.patch(`/tickets/${ticketId}/status`, {
        status: 'DIPROSES',
      });
      await fetchTickets();
    } catch (error: unknown) {
      const msg =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Gagal memperbarui status pengerjaan tugas.';
      alert(msg);
    } finally {
      setStartingTaskId(null);
    }
  };

  const formatDeadline = (iso: string | null): { formatted: string; isPast: boolean } => {
    if (!iso) return { formatted: 'Tidak ada deadline', isPast: false };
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

  return (
    <div className="rsia-page">
      {/* 1. HEADER OPERASIONAL STAF (Grid 12 Kolom: 8 Info + 4 Aksi) */}
      <section className="bg-brand-deep text-white rounded-2xl border border-brand-deeper shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6 items-center">
          <div className="lg:col-span-8 space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-brand-mint">
              {userDivisi} • {userRole} Siaga
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
              {getGreeting()}, {userName}
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl leading-relaxed">
              Terdapat{' '}
              <span className="font-bold text-white underline decoration-brand-orange underline-offset-4">
                {tugasAktif.length} tugas aktif
              </span>{' '}
              yang memerlukan penanganan Anda hari ini.
            </p>
          </div>

          <div className="lg:col-span-4 flex flex-wrap lg:justify-end items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate('/laporkan-masalah')}
              className="flex-1 sm:flex-none h-10 px-4 bg-brand-orange hover:bg-[#e06934] text-white font-bold text-xs sm:text-sm rounded-lg shadow-xs transition flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Laporkan Masalah</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/semua-tugas')}
              className="flex-1 sm:flex-none h-10 px-4 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs sm:text-sm rounded-lg border border-white/20 transition flex items-center justify-center gap-2"
            >
              <span>Semua Tugas</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 2. STATISTIK CEPAT (Grid 3 Kolom Sejajar 4/12 x 3) */}
      <section className="rsia-kpi-grid-3">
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
              {tugasAktif.length}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Perlu diselesaikan segera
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
              {tugasSelesai.length}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Tercatat di riwayat selesai
            </p>
          </div>
        </div>

        {/* Prioritas Tinggi */}
        <div className="rsia-kpi-card">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Prioritas Tinggi
            </span>
            <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-rose-600 tracking-tight tabular-nums">
              {tugasPrioritasAtauTerlambat.length}
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-1 truncate">
              Urgensi tinggi &amp; lewat batas waktu
            </p>
          </div>
        </div>
      </section>

      {/* 3. DAFTAR TUGAS PRIORITAS HARI INI */}
      <section className="rsia-panel">
        {/* Header & Search */}
        <div className="rsia-panel-header">
          <div>
            <h2 className="text-base font-extrabold text-clinical-ink tracking-tight flex items-center gap-2">
              <span>Tugas Prioritas Hari Ini</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 tabular-nums">
                {filteredList.length}
              </span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar tiket penugasan yang ditugaskan kepada Anda
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <input
              type="text"
              placeholder="Cari nama tugas atau ruangan..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-10 pl-9 pr-3.5 bg-white border border-clinical-border rounded-lg text-xs sm:text-sm font-medium text-clinical-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-deep transition"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          </div>
        </div>

        <div className="p-5 space-y-4">
        {/* Tab Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterPrioritas('ALL')}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 ${
              filterPrioritas === 'ALL'
                ? 'bg-brand-deep text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Semua Aktif ({tugasAktif.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterPrioritas('HIGH')}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 flex items-center gap-1.5 ${
              filterPrioritas === 'HIGH'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Mendesak ({tugasPrioritasAtauTerlambat.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterPrioritas('MENUNGGU_TRIASE')}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 ${
              filterPrioritas === 'MENUNGGU_TRIASE'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            Belum Dikerjakan
          </button>
          <button
            type="button"
            onClick={() => setFilterPrioritas('DIPROSES')}
            className={`h-9 px-4 rounded-xl text-xs font-bold transition whitespace-nowrap active:scale-95 ${
              filterPrioritas === 'DIPROSES'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Sedang Dikerjakan
          </button>
        </div>

        {/* List Card Tugas */}
        {loading ? (
          <div className="py-16 text-center space-y-3">
            <div className="w-9 h-9 border-3 border-brand-deep border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="text-xs font-bold text-slate-400">Memuat penugasan Anda...</p>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="py-12 px-4 text-center border-2 border-dashed border-clinical-border rounded-3xl bg-slate-50/50 space-y-3">
            <div className="w-12 h-12 bg-blue-50 text-blue-700 rounded-2xl flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-bold text-clinical-ink">Tidak ada tugas tertunda!</p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                {searchQuery
                  ? 'Tidak ada tugas yang sesuai dengan pencarian.'
                  : 'Bagus! Semua tugas aktif telah Anda selesaikan dengan baik.'}
              </p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredList.map((ticket) => {
              const pStyle = getPriorityStyle(ticket.prioritas);
              const dl = formatDeadline(ticket.deadline);

              return (
                <div
                  key={ticket.id}
                  onClick={() => navigate(`/detail-tugas/${ticket.id}`)}
                  className="group relative bg-white hover:bg-slate-50/70 border border-clinical-border hover:border-brand-mint rounded-3xl p-5 shadow-xs hover:shadow-md transition cursor-pointer flex flex-col justify-between gap-4 overflow-hidden"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${pStyle.bar}`} />

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="font-mono text-xs font-extrabold text-brand-deep bg-blue-50 px-2.5 py-1 rounded-xl">
                        #T-{String(ticket.id).padStart(3, '0')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${pStyle.badge}`}>
                          {pStyle.label}
                        </span>
                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border uppercase ${getStatusStyle(ticket.status)}`}>
                          {getStatusLabel(ticket.status)}
                        </span>
                      </div>
                    </div>

                    <h3 className="text-base font-extrabold text-clinical-ink group-hover:text-brand-deep transition leading-snug line-clamp-2">
                      {ticket.judul}
                    </h3>

                    <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                      {ticket.deskripsi}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-clinical-border/60 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-y-1 gap-x-3 text-xs text-slate-500">
                      {ticket.lokasi && (
                        <div className="flex items-center gap-1 text-slate-600 font-semibold">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[160px]">{ticket.lokasi}</span>
                        </div>
                      )}
                      {ticket.divisi?.nama && (
                        <span className="text-[11px] text-slate-400">• {ticket.divisi.nama}</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-1">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Clock className={`w-3.5 h-3.5 shrink-0 ${dl.isPast ? 'text-rose-500' : 'text-slate-400'}`} />
                        <span className={`text-[11px] font-semibold ${dl.isPast ? 'text-rose-600 font-bold' : 'text-slate-500'}`}>
                          {dl.formatted}
                        </span>
                        {dl.isPast && (
                          <span className="text-[9px] font-bold uppercase bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded-full">
                            SLA Lewat
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {ticket.status === 'MENUNGGU_TRIASE' && (
                          <button
                            type="button"
                            disabled={startingTaskId === ticket.id}
                            onClick={(e) => handleKerjakanTugas(e, ticket.id)}
                            className="h-10 px-3.5 bg-brand-orange hover:bg-brand-orange/90 active:scale-95 text-white rounded-2xl text-xs font-bold transition flex items-center gap-1 disabled:opacity-50"
                          >
                            <span>{startingTaskId === ticket.id ? 'Memproses...' : 'Kerjakan'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/detail-tugas/${ticket.id}`);
                          }}
                          className="h-10 px-3.5 bg-brand-deep group-hover:bg-brand-orange text-white rounded-2xl text-xs font-bold transition flex items-center gap-1 shrink-0"
                        >
                          <span>Lihat</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
      </section>
    </div>
  );
}
