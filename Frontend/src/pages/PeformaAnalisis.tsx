// Frontend/src/pages/PeformaAnalisis.tsx
import React, { useEffect, useState } from 'react';
import api from '../services/api';

interface Ticket {
  id: number;
  judul: string;
  prioritas: 'LOW' | 'MEDIUM' | 'HIGH';
  status: string;
  deadline: string | null;
  createdAt: string;
  completedAt: string | null;
  divisi?: { id: number; nama: string } | null;
}

interface DivisiStat {
  namaDivisi: string;
  totalTugas: number;
  selesai: number;
  aktif: number;
  tepatWaktu: number;
  terlambat: number;
  persentaseSLA: number;
}

const PeformaAnalisis: React.FC = () => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchPerformanceData = async () => {
      try {
        setLoading(true);
        const res = await api.get('/tickets');
        const data: Ticket[] = Array.isArray(res.data)
          ? res.data
          : res.data?.data || [];
        setTickets(data);
      } catch (err) {
        console.error('Gagal memuat data analisis performa:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchPerformanceData();
  }, []);

  const totalTugas = tickets.length;
  const tugasSelesai = tickets.filter((t) => t.status === 'SELESAI');
  const tugasAktif = tickets.filter(
    (t) => t.status !== 'SELESAI' && t.status !== 'DITOLAK'
  );

  const selesaiTepatWaktu = tugasSelesai.filter((t) => {
    if (!t.deadline) return true;
    const selesaiDate = t.completedAt ? new Date(t.completedAt) : new Date();
    return selesaiDate <= new Date(t.deadline);
  });

  const persentaseSLATotal =
    tugasSelesai.length > 0
      ? Math.round((selesaiTepatWaktu.length / tugasSelesai.length) * 100)
      : 100;

  // Hitung rata-rata jam penyelesaian dari database nyata
  const durasiJamList = tugasSelesai
    .filter((t) => t.createdAt && t.completedAt)
    .map((t) => {
      const start = new Date(t.createdAt).getTime();
      const end = new Date(t.completedAt as string).getTime();
      return Math.max(0.1, (end - start) / (1000 * 60 * 60));
    });

  const rataRataJam =
    durasiJamList.length > 0
      ? (
          durasiJamList.reduce((acc, curr) => acc + curr, 0) /
          durasiJamList.length
        ).toFixed(1)
      : '0.0';

  // Pengelompokan performa berdasarkan Divisi RSIA nyata
  const divisiMap = new Map<string, DivisiStat>();
  tickets.forEach((t) => {
    const namaDivisi = t.divisi?.nama || 'Lintas Divisi / Umum';
    if (!divisiMap.has(namaDivisi)) {
      divisiMap.set(namaDivisi, {
        namaDivisi,
        totalTugas: 0,
        selesai: 0,
        aktif: 0,
        tepatWaktu: 0,
        terlambat: 0,
        persentaseSLA: 100,
      });
    }

    const stat = divisiMap.get(namaDivisi)!;
    stat.totalTugas += 1;

    if (t.status === 'SELESAI') {
      stat.selesai += 1;
      const selesaiTime = t.completedAt ? new Date(t.completedAt) : new Date();
      if (!t.deadline || selesaiTime <= new Date(t.deadline)) {
        stat.tepatWaktu += 1;
      } else {
        stat.terlambat += 1;
      }
    } else if (t.status !== 'DITOLAK') {
      stat.aktif += 1;
      if (t.deadline && new Date(t.deadline) < new Date()) {
        stat.terlambat += 1;
      }
    }

    stat.persentaseSLA =
      stat.selesai > 0
        ? Math.round((stat.tepatWaktu / stat.selesai) * 100)
        : 100;
  });

  const divisiStats = Array.from(divisiMap.values()).sort(
    (a, b) => b.totalTugas - a.totalTugas
  );

  return (
    <div className="rsia-page">
      <div className="rsia-page-header">
        <div>
          <p className="rsia-eyebrow">Analitik Operasional • Kinerja Divisi</p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight mt-0.5">
            Analisis Performa &amp; Kepatuhan SLA Divisi
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Data analitik real-time yang dihitung langsung dari riwayat tiket dan penyelesaian tugas RSIA Qurrata A&apos;yun.
          </p>
        </div>
      </div>

      {/* Kartu Ringkasan Utama (Grid 4 Kolom Sejajar) */}
      <div className="rsia-kpi-grid-4">
        <div className="rsia-kpi-card">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Kepatuhan SLA RS
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-[#0f5c43] tabular-nums">
              {persentaseSLATotal}%
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {selesaiTepatWaktu.length} dari {tugasSelesai.length} tugas tepat waktu
            </p>
          </div>
        </div>

        <div className="rsia-kpi-card">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Total Tiket &amp; Tugas
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{totalTugas}</p>
            <p className="text-[11px] text-slate-500 mt-1">
              {tugasAktif.length} aktif • {tugasSelesai.length} selesai
            </p>
          </div>
        </div>

        <div className="rsia-kpi-card">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Rata-Rata Penyelesaian
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-blue-700 tabular-nums">
              {rataRataJam} <span className="text-sm font-semibold">Jam</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Dari waktu lapor hingga selesai
            </p>
          </div>
        </div>

        <div className="rsia-kpi-card">
          <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Divisi Terpantau
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <p className="text-3xl font-extrabold text-indigo-700 tabular-nums">
              {divisiStats.length}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              Unit kerja aktif RSIA
            </p>
          </div>
        </div>
      </div>

      {/* Grid 2 Kolom Performa Per Divisi */}
      <div className="rsia-panel">
        <div className="rsia-panel-header">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              Perbandingan Kinerja Penyelesaian Tugas per Divisi
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rincian rasio kepatuhan SLA dan beban kerja per unit kerja.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-[#0f5c43] border border-emerald-200 tabular-nums">
            {divisiStats.length} Divisi
          </span>
        </div>

        <div className="p-5">
          {loading ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Memuat data analitik dari database...
            </p>
          ) : divisiStats.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Belum ada data tiket di database untuk dianalisis.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {divisiStats.map((d) => (
                <div
                  key={d.namaDivisi}
                  className="p-4 rounded-xl border border-clinical-border bg-slate-50/50 space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm truncate">
                        {d.namaDivisi}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Total: <strong className="tabular-nums text-slate-700">{d.totalTugas}</strong> tugas ({d.selesai} selesai,{' '}
                        {d.aktif} aktif, {d.terlambat} terlambat)
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-md text-xs font-bold shrink-0 tabular-nums ${
                        d.persentaseSLA >= 85
                          ? 'bg-emerald-100 text-emerald-800'
                          : d.persentaseSLA >= 60
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      SLA {d.persentaseSLA}%
                    </span>
                  </div>

                  <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        d.persentaseSLA >= 85
                          ? 'bg-emerald-600'
                          : d.persentaseSLA >= 60
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${d.persentaseSLA}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PeformaAnalisis;