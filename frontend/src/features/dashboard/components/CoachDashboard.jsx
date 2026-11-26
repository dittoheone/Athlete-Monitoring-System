import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { dashboardAPI, matchAPI, scheduleAPI, workloadAPI } from "../../../services/api";
import { Trophy, Star, AlertCircle, Calendar, Medal, Download, Plus, Activity, TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useToast } from "../../../hooks/useToast";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from "recharts";
import { useQuery } from "@tanstack/react-query";
import { SkeletonCard, SkeletonList } from "../../../components/common/SkeletonLoader";
import { useTheme } from "../../../context/ThemeContext";
import { useAuth } from "../../../context/AuthContexts";
import WorkloadModal from "../../teams/components/WorkloadModal";
import { generatePDFReport } from "../../../utils/pdfGenerator";
import ExecutiveReportModal from "../../reports/components/ExecutiveReportModal";

export default function Dashboard() {
  const { addToast } = useToast();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const isMedis = location.pathname.startsWith('/medis') || user?.role === 'medis';
  const rolePrefix = isMedis ? '/medis' : '/coach';
  const [isWorkloadModalOpen, setIsWorkloadModalOpen] = useState(false);
  const [isExecutiveReportOpen, setIsExecutiveReportOpen] = useState(false);

  const { data: teamStats, isLoading: loadingOverview } = useQuery({
    queryKey: ['teamOverview'],
    queryFn: () => dashboardAPI.getTeamOverview().then(res => res.data)
  });

  const { data: matches = [], isLoading: loadingMatches } = useQuery({
    queryKey: ['matches'],
    queryFn: () => matchAPI.getAll().then(res => res.data)
  });

  const { data: schedules = [], isLoading: loadingSchedules } = useQuery({
    queryKey: ['schedules'],
    queryFn: () => scheduleAPI.getAll().then(res => res.data)
  });

  const { data: acwrSummary = [], isLoading: loadingAcwr, refetch: refetchAcwr } = useQuery({
    queryKey: ['acwrSummary'],
    queryFn: () => workloadAPI.getTeamSummary().then(res => res.data)
  });

  const loading = loadingOverview || loadingMatches || loadingSchedules || loadingAcwr;

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-gray-100 dark:border-slate-700 shadow-sm">
          <div className="space-y-2">
            <div className="w-48 h-7 bg-gray-200 dark:bg-slate-700 rounded-lg"></div>
            <div className="w-64 h-4 bg-gray-100 dark:bg-slate-700/60 rounded-md"></div>
          </div>
          <div className="flex gap-3">
            <div className="w-40 h-10 bg-gray-200 dark:bg-slate-700 rounded-xl"></div>
            <div className="w-40 h-10 bg-gray-200 dark:bg-slate-700 rounded-xl"></div>
          </div>
        </div>

        {/* Stats Cards Skeleton */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>

        {/* ACWR Section Skeleton */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <div className="w-64 h-6 bg-gray-200 dark:bg-slate-700 rounded-lg"></div>
            <div className="w-48 h-4 bg-gray-100 dark:bg-slate-700/60 rounded-md"></div>
          </div>
          <div className="w-full h-10 bg-gray-100 dark:bg-slate-700/40 rounded-xl"></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        </div>

        {/* Charts & Lists Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white dark:bg-slate-800 h-80 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex items-center justify-center relative overflow-hidden">
            <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-gray-100/60 dark:via-slate-700/40 to-transparent" />
            <div className="w-3/4 h-48 bg-gray-100 dark:bg-slate-700/60 rounded-2xl"></div>
          </div>
          <div className="lg:col-span-1 bg-white dark:bg-slate-800 h-80 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 overflow-hidden">
            <SkeletonList count={3} />
          </div>
        </div>
      </div>
    );
  }

  const injuredCount = teamStats?.statusDistribution?.Cedera || 0;
  
  const chartData = [...matches]
    .sort((a, b) => new Date(a.match_date) - new Date(b.match_date))
    .slice(-5)
    .map(m => ({
      name: `vs ${m.opponent_name}`,
      rating: parseFloat(m.average_rating) || 0,
      goals: parseInt(m.total_goals) || 0,
    }));

  const overallAvgRating = matches.length > 0
    ? (matches.reduce((sum, m) => sum + (parseFloat(m.average_rating) || 0), 0) / matches.length).toFixed(1)
    : "0.0";
    
  const now = new Date();
  const futureSchedules = schedules.filter(s => new Date(s.date) >= now).sort((a, b) => new Date(a.date) - new Date(b.date));
  const nearestSchedule = futureSchedules.length > 0 ? futureSchedules[0] : null;

  const topAthletes = [...(teamStats?.athletes || [])]
    .sort((a, b) => (b.spkScore || 0) - (a.spkScore || 0))
    .slice(0, 5);

  const handleExportPDF = () => {
    const allAthletes = teamStats?.athletes || [];
    const fitCount = allAthletes.filter(a => !a.status || a.status === "Fit").length;
    const optimalAcwrCount = acwrSummary.filter(a => a.acwr >= 0.8 && a.acwr <= 1.3).length;
    const underTrainingCount = acwrSummary.filter(a => a.acwr < 0.8).length;

    // Primary Table: Ringkasan Eksekutif KPI Tim
    const kpiColumns = ["Indikator Kunci Tim", "Nilai Aktual", "Status dan Keterangan"];
    const kpiData = [
      ["Total Skuad Atlet", `${allAthletes.length} Pemain`, "Terdaftar aktif dalam pemantauan sistem"],
      ["Pemain Siap Bertanding", `${fitCount} Pemain`, "Kondisi fisik prima dan siap dimainkan"],
      ["Pemain Dalam Perawatan", `${injuredCount} Pemain`, "Mengalami cedera atau masa rehabilitasi"],
      ["Rata-rata Rating Tim", `${overallAvgRating} / 10.0`, "Berdasarkan performa pertandingan terakhir"],
      ["Zona Kebugaran Optimal", `${optimalAcwrCount} Pemain`, "Rasio beban kerja ideal dan minim risiko"]
    ];

    const extraTables = [];

    // Extra Table 1: Distribusi Risiko Beban Kerja
    extraTables.push({
      title: "Analisis Distribusi Beban Kerja dan Risiko Cedera",
      columns: ["Kategori Kebugaran", "Rentang Rasio", "Jumlah Atlet", "Rekomendasi Tindakan Medis dan Pelatih"],
      data: [
        ["Kurang Latihan", "< 0.80", `${underTrainingCount} Pemain`, "Tingkatkan intensitas bertahap agar kebugaran tidak menurun."],
        ["Zona Optimal", "0.80 - 1.30", `${optimalAcwrCount} Pemain`, "Pertahankan volume latihan saat ini. Risiko cedera paling rendah."],
        ["Peringatan Beban Tinggi", "1.31 - 1.50", `${acwrSummary.filter(a => a.acwr > 1.3 && a.acwr <= 1.5).length} Pemain`, "Pantau kelelahan atlet, berikan sesi pemulihan ekstra."],
        ["Risiko Tinggi Overload", "> 1.50", `${acwrSummary.filter(a => a.acwr > 1.5).length} Pemain`, "Kurangi porsi latihan intensif segera guna mencegah cedera akut."]
      ]
    });

    // Extra Table 2: Daftar Perhatian Khusus
    const attentionList = allAthletes.filter(a => {
      const acwrItem = acwrSummary.find(item => item.athlete_id === a.id);
      const acwrVal = acwrItem ? acwrItem.acwr : 1.0;
      return a.status === "Cedera" || acwrVal > 1.3 || acwrVal < 0.8;
    });

    if (attentionList.length > 0) {
      extraTables.push({
        title: "Daftar Atlet Perhatian Khusus",
        columns: ["Nama Atlet", "Posisi", "Status Medis", "Rasio Beban", "Kondisi Fisik"],
        data: attentionList.map(a => {
          const acwrItem = acwrSummary.find(item => item.athlete_id === a.id);
          const acwrVal = acwrItem ? acwrItem.acwr : 1.0;
          const riskStatus = acwrItem ? acwrItem.risk_status : "Optimal";
          return [a.name, a.position, a.status || "Fit", `${acwrVal}`, riskStatus];
        })
      });
    }

    // Extra Table 3: Rincian Seluruh Skuad
    extraTables.push({
      title: "Rincian Status Kesiapan Seluruh Skuad",
      columns: ["Nama Atlet", "Posisi", "Status Medis", "Skor Kesiapan", "Rasio Beban", "Kategori Risiko"],
      data: allAthletes.map(a => {
        const acwrItem = acwrSummary.find(item => item.athlete_id === a.id);
        return [
          a.name,
          a.position,
          a.status || "Fit",
          a.spkScore ? parseFloat(a.spkScore).toFixed(1) : "0.0",
          acwrItem ? `${acwrItem.acwr}` : "1.0",
          acwrItem ? acwrItem.risk_status : "Optimal"
        ];
      })
    });

    generatePDFReport("Laporan Eksekutif Kesiapan dan Beban Kerja Tim", kpiColumns, kpiData, "Laporan_Eksekutif_Tim_AMS.pdf", extraTables);
    addToast("Laporan eksekutif berhasil diunduh!", "success");
  };

  const dangerAthletes = acwrSummary.filter(a => a.acwr > 1.5 || a.acwr >= 1.3);

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6 animate-fade-in">
      
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            Dashboard Pelatih
            <span className="text-xs font-bold bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 px-3 py-1 rounded-full border border-blue-200 dark:border-blue-800">
              Elite Standard
            </span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-300 mt-1">Ringkasan performa tim, jadwal pertandingan, dan pemantauan rasio beban kerja.</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full md:w-auto">
          {isMedis && (
            <button
              onClick={() => setIsWorkloadModalOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md hover:shadow-lg transition-all"
            >
              <Plus className="w-4 h-4" />
              Catat Beban Latihan Tim
            </button>
          )}

          <button
            onClick={() => setIsExecutiveReportOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-xl font-bold text-xs shadow-md transition-all shadow-indigo-500/20"
          >
            <Download className="w-4 h-4 text-white" />
            Unduh Laporan Eksekutif
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div 
          onClick={() => navigate(`${rolePrefix}/matches`)}
          className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Total Pertandingan</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{matches.length}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-blue-50 dark:bg-blue-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-blue-600 dark:text-blue-400" />
          </div>
        </div>

        <div 
          onClick={() => navigate(isMedis ? "/medis/recommendations" : "/coach/performance")}
          className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Rata-rata Rating</p>
            <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{overallAvgRating}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-yellow-50 dark:bg-yellow-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Star className="w-5 h-5 sm:w-6 sm:h-6 text-yellow-500 dark:text-yellow-400" />
          </div>
        </div>

        <div 
          onClick={() => navigate(isMedis ? "/medis/injuries" : "/coach/athletes", isMedis ? undefined : { state: { filterStatus: "Cedera" } })}
          className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Pemain Cedera</p>
            <p className="text-xl sm:text-2xl font-bold text-red-600 dark:text-red-400">{injuredCount}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-red-50 dark:bg-red-900/30 rounded-xl flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 text-red-600 dark:text-red-400" />
          </div>
        </div>

        <div 
          onClick={() => navigate(`${rolePrefix}/training`)}
          className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-5 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div>
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-1">Jadwal Terdekat</p>
            <p className="text-sm font-bold text-gray-900 dark:text-white mt-0.5 truncate max-w-[120px] sm:max-w-none">{nearestSchedule ? nearestSchedule.title : "Tidak Ada"}</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-200">{nearestSchedule ? new Date(nearestSchedule.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) : "-"}</p>
          </div>
          <div className="w-10 h-10 sm:w-12 sm:h-12 bg-purple-50 dark:bg-purple-900/30 rounded-xl flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600 dark:text-purple-400" />
          </div>
        </div>
      </div>

      {/* ACWR Workload Monitoring Widget */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">Pantauan Risiko Cedera Beban Latihan</h3>
          </div>
          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Analisis Rasio Jangka Pendek vs Panjang</span>
        </div>

        {(() => {
          const activeWorkloadAthletes = acwrSummary.filter(a => (a.acute_load > 0 || a.chronic_load > 0) && a.has_records);
          
          return (
            <>
              {activeWorkloadAthletes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 p-2.5 sm:p-3 bg-gray-50 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-slate-700 text-[11px] sm:text-xs font-bold">
                  <span className="text-gray-500 dark:text-gray-400 mr-1">Distribusi:</span>
                  <span className="px-2 py-0.5 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 rounded-lg">
                    Optimal: {activeWorkloadAthletes.filter(a => a.acwr >= 0.8 && a.acwr < 1.3).length}
                  </span>
                  <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300 rounded-lg">
                    Peringatan: {activeWorkloadAthletes.filter(a => a.acwr >= 1.3 && a.acwr <= 1.5).length}
                  </span>
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 rounded-lg">
                    Risiko Tinggi: {activeWorkloadAthletes.filter(a => a.acwr > 1.5).length}
                  </span>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 rounded-lg">
                    Kurang: {activeWorkloadAthletes.filter(a => a.acwr < 0.8).length}
                  </span>
                </div>
              )}

              {activeWorkloadAthletes.length === 0 ? (
                <div className="p-6 text-center bg-gray-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-gray-200 dark:border-slate-700 text-xs text-gray-500">
                  {isMedis 
                    ? <>Belum ada catatan beban latihan aktif. Klik <span className="font-bold text-blue-600">Catat Beban Latihan Tim</span> untuk memulai (atlet tanpa beban latihan tidak ditampilkan).</>
                    : <>Belum ada beban latihan aktif pada tim ini. Beban latihan dicatat oleh tim medis (atlet dengan beban 0 tidak ditampilkan).</>
                  }
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                  {[...activeWorkloadAthletes].sort((a, b) => Math.abs(b.acwr - 1.0) - Math.abs(a.acwr - 1.0)).slice(0, 3).map((item) => (
                    <div 
                      key={item.athlete_id}
                      className={`p-3.5 sm:p-4 rounded-xl border transition-all hover:shadow-md ${
                        item.risk_color === 'red' 
                          ? 'bg-red-50/70 dark:bg-red-900/20 border-red-200 dark:border-red-800' 
                          : item.risk_color === 'yellow'
                          ? 'bg-yellow-50/70 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800'
                          : 'bg-green-50/70 dark:bg-green-900/20 border-green-200 dark:border-green-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        {/* Athlete name touch target */}
                        <div 
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`${rolePrefix}/athletes/${item.athlete_id}-${item.name.toLowerCase().replace(/\s+/g, '-')}`);
                          }}
                          className="min-w-0 pr-2 cursor-pointer group"
                          title="Buka profil atlet"
                        >
                          <p className="font-bold text-sm text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 group-hover:underline truncate transition-colors flex items-center gap-1">
                            {item.name}
                            <span className="text-[10px] text-blue-500 font-normal">↗</span>
                          </p>
                          <p className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">{item.position}</p>
                        </div>
                        <span className={`text-xs font-black px-2.5 py-1 rounded-lg shrink-0 ${
                          item.risk_color === 'red' ? 'bg-red-600 text-white animate-pulse' :
                          item.risk_color === 'yellow' ? 'bg-yellow-500 text-white' :
                          'bg-green-600 text-white'
                        }`}>
                          Rasio {item.acwr}
                        </span>
                      </div>

                      {/* Clean 2-row layout to prevent crowding or spilling on mobile */}
                      <div className="pt-2 border-t border-black/5 dark:border-white/5 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-gray-600 dark:text-gray-300">
                          <span className="flex items-center gap-1 min-w-0">
                            {item.risk_color === 'red' ? <AlertTriangle className="w-3.5 h-3.5 text-red-600 shrink-0" /> : <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0" />}
                            <span className="truncate">{item.risk_status}</span>
                          </span>
                          <span className="text-[10px] text-gray-400 font-semibold shrink-0 ml-2">{item.acute_load} AU</span>
                        </div>

                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          {/* Selesaikan Latihan Button (Coach & Medis) */}
                          {!item.is_completed ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                workloadAPI.completeWorkload(item.athlete_id)
                                  .then(() => {
                                    refetchAcwr();
                                    addToast('Beban latihan ditandai selesai', 'success');
                                  })
                                  .catch(() => addToast('Gagal menandai selesai', 'error'));
                              }}
                              className="text-[11px] text-white bg-blue-600 hover:bg-blue-700 active:scale-95 rounded-lg px-2.5 py-1 font-bold transition-all flex items-center gap-1 shadow-sm"
                              title="Tandai latihan telah selesai dilaksanakan"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Selesai
                            </button>
                          ) : (
                            <span className="text-[10px] text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/40 rounded-lg px-2 py-0.5 font-bold">
                              ✓ Tuntas
                            </span>
                          )}

                          {/* Hapus Button (Medis only) */}
                          {isMedis && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                workloadAPI.delete(item.athlete_id)
                                  .then(() => {
                                    refetchAcwr();
                                    addToast('Beban latihan dihapus', 'success');
                                  })
                                  .catch(() => addToast('Gagal menghapus beban latihan', 'error'));
                              }}
                              className="text-[11px] text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-lg px-2.5 py-1 font-bold transition-all shadow-sm"
                              title="Hapus beban latihan atlet ini"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          );
        })()}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 flex flex-col">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Statistik Pertandingan Terakhir</h3>
          </div>
          
          <div className="w-full h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme === 'dark' ? '#334155' : '#f0f0f0'} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: theme === 'dark' ? '#94a3b8' : '#6b7280' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: theme === 'dark' ? '#94a3b8' : '#6b7280' }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                  cursor={{ fill: theme === 'dark' ? '#334155' : '#f9fafb' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="rating" name="Rating Tim" fill="#4f46e5" radius={[4, 4, 0, 0]} maxBarSize={40} />
                <Bar dataKey="goals" name="Gol" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top Athletes Table */}
        <div className="lg:col-span-1 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex flex-col overflow-hidden">
          <div className="p-5 border-b border-gray-100 dark:border-slate-700 flex items-center justify-between">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">Peringkat Performa Atlet</h3>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2.5 py-1 rounded-full">Top 5</span>
          </div>
          
          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-200">
              <thead className="bg-gray-50 dark:bg-slate-900/50 text-xs text-gray-500 dark:text-gray-200 font-semibold border-b border-gray-100 dark:border-slate-700">
                <tr>
                  <th className="px-5 py-3.5 w-16 text-center">Rank</th>
                  <th className="px-5 py-3.5">Nama Atlet</th>
                  <th className="px-5 py-3.5 text-right">SPK</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-slate-700/50">
                {topAthletes.map((athlete, index) => (
                  <tr 
                    key={athlete.id} 
                    onClick={() => navigate(`${rolePrefix}/athletes/${athlete.id}-${athlete.name.toLowerCase().replace(/\s+/g, '-')}`)}
                    className="hover:bg-indigo-50/50 dark:hover:bg-slate-700/50 transition-all cursor-pointer group"
                  >
                    <td className="px-5 py-3.5">
                      <div className="flex justify-center">
                        {index === 0 && <Medal className="w-5 h-5 text-yellow-500 dark:text-yellow-400 drop-shadow-sm group-hover:scale-110 transition-transform" />}
                        {index === 1 && <Medal className="w-5 h-5 text-gray-400 drop-shadow-sm group-hover:scale-110 transition-transform" />}
                        {index === 2 && <Medal className="w-5 h-5 text-amber-600 drop-shadow-sm group-hover:scale-110 transition-transform" />}
                        {index > 2 && <span className="font-bold text-gray-400 text-xs">{index + 1}</span>}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">{athlete.name}</div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-300 font-medium">{athlete.position}</div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 font-bold rounded-lg text-xs">
                        {athlete.spkScore ? parseFloat(athlete.spkScore).toFixed(1) : "0.0"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      <WorkloadModal
        isOpen={isWorkloadModalOpen}
        onClose={() => setIsWorkloadModalOpen(false)}
        onSuccess={() => {
          refetchAcwr();
          addToast("Workload latihan berhasil dicatat!", "success");
        }}
      />

      <ExecutiveReportModal
        isOpen={isExecutiveReportOpen}
        onClose={() => setIsExecutiveReportOpen(false)}
        athletes={teamStats?.athletes || []}
      />
    </div>
  );
}
