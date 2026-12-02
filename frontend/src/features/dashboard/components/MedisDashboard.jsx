import { useState, useEffect } from "react";
import { Users, ShieldAlert, Sun, BarChart2, ChevronDown, ChevronUp, Download, Activity, Plus, AlertTriangle, CheckCircle2 } from "lucide-react";
import { athleteAPI, dashboardAPI, workloadAPI } from "../../../services/api";
import { Link, useNavigate } from "react-router-dom";
import { SkeletonCard, SkeletonList } from "../../../components/common/SkeletonLoader";
import { useTheme } from "../../../context/ThemeContext";
import { useQuery } from "@tanstack/react-query";
import ExecutiveReportModal from "../../reports/components/ExecutiveReportModal";
import WorkloadModal from "../../teams/components/WorkloadModal";
import { useToast } from "../../../hooks/useToast";

export default function Dashboard() {
  const { theme } = useTheme();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [isExecutiveReportOpen, setIsExecutiveReportOpen] = useState(false);
  const [isWorkloadModalOpen, setIsWorkloadModalOpen] = useState(false);

  const ALERT_COLORS = {
    red: {
      container: 'bg-red-50 dark:bg-red-900/20 border-red-100 dark:border-red-800/30',
      dot: 'bg-red-500',
      text: 'text-red-600 dark:text-red-400'
    },
    orange: {
      container: 'bg-orange-50 dark:bg-orange-900/20 border-orange-100 dark:border-orange-800/30',
      dot: 'bg-orange-500',
      text: 'text-orange-600 dark:text-orange-400'
    },
    yellow: {
      container: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-100 dark:border-yellow-800/30',
      dot: 'bg-yellow-500',
      text: 'text-yellow-600 dark:text-yellow-400'
    },
    blue: {
      container: 'bg-blue-50 dark:bg-blue-900/20 border-blue-100 dark:border-blue-800/30',
      dot: 'bg-blue-500',
      text: 'text-blue-600 dark:text-blue-400'
    },
    green: {
      container: 'bg-green-50 dark:bg-green-900/20 border-green-100 dark:border-green-800/30',
      dot: 'bg-green-500',
      text: 'text-green-600 dark:text-green-400'
    }
  };
  const { data: athletes = [], isLoading: loadingAthletes } = useQuery({
    queryKey: ['athletes'],
    queryFn: () => athleteAPI.getAll().then(res => res.data)
  });

  const { data: alerts = [], isLoading: loadingAlerts } = useQuery({
    queryKey: ['teamAlerts'],
    queryFn: () => dashboardAPI.getTeamAlerts().then(res => res.data)
  });

  const { data: acwrSummary = [], refetch: refetchAcwr } = useQuery({
    queryKey: ['acwrSummary'],
    queryFn: () => workloadAPI.getTeamSummary().then(res => res.data)
  });

  const [expandedAlert, setExpandedAlert] = useState(null);

  const toggleAlert = (idx) => {
    if (expandedAlert === idx) {
      setExpandedAlert(null);
    } else {
      setExpandedAlert(idx);
    }
  };

  const stats = {
    total: athletes.length,
    cedera: athletes.filter((a) => a.status === "Cedera").length,
    rehabilitasi: athletes.filter((a) => a.status === "Rehabilitasi").length,
    underperform: athletes.filter((a) => a.status === "Underperform").length,
  };

  const statusCounts = {
    Prima: athletes.filter((a) => a.status === "Prima").length,
    Fit: athletes.filter((a) => a.status === "Fit").length,
    Underperform: athletes.filter((a) => a.status === "Underperform").length,
    Cedera: athletes.filter((a) => a.status === "Cedera").length,
    Rehabilitasi: athletes.filter((a) => a.status === "Rehabilitasi").length,
  };

  const maxStatus = Math.max(...Object.values(statusCounts), 1); // Avoid div by 0

  if (loadingAthletes || loadingAlerts) {
    return (
      <div className="max-w-7xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">Dashboard</h1>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
            <SkeletonList count={5} />
          </div>
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
            <SkeletonList count={3} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">Dashboard Medis & RTP</h1>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-300 mt-1">Pantau status kesehatan, beban kerja atlet, dan pemulihan cedera.</p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto">
          <button
            onClick={() => setIsWorkloadModalOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md hover:shadow-lg transition-all"
          >
            <Plus className="w-4 h-4" />
            Catat Beban Latihan Tim
          </button>
          <button
            onClick={() => setIsExecutiveReportOpen(true)}
            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-bold text-xs shadow-md transition-all shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh Laporan Eksekutif Medis
          </button>
        </div>
      </div>

      {/* Top Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div 
          onClick={() => navigate("/dashboard/athletes", { state: { filterStatus: "Semua" } })}
          className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div className="flex items-center space-x-3">
            <div className="bg-blue-50 dark:bg-blue-900/30 p-2 sm:p-2.5 rounded-lg shrink-0">
              <Users className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-200 font-medium">Total Atlet</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.total}</p>
            </div>
          </div>
        </div>

        <div 
          onClick={() => navigate("/dashboard/athletes", { state: { filterStatus: "Cedera" } })}
          className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div className="flex items-center space-x-3">
            <div className="bg-red-50 dark:bg-red-900/30 p-2 sm:p-2.5 rounded-lg shrink-0">
              <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-200 font-medium">Cedera</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.cedera}</p>
            </div>
          </div>
        </div>

        <div 
          onClick={() => navigate("/dashboard/athletes", { state: { filterStatus: "Rehabilitasi" } })}
          className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div className="flex items-center space-x-3">
            <div className="bg-yellow-50 dark:bg-yellow-900/30 p-2 sm:p-2.5 rounded-lg shrink-0">
              <Sun className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-200 font-medium">Rehabilitasi</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.rehabilitasi}</p>
            </div>
          </div>
        </div>

        <div 
          onClick={() => navigate("/dashboard/athletes", { state: { filterStatus: "Underperform" } })}
          className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex items-center justify-between hover:-translate-y-1 hover:shadow-xl transition-all duration-300 cursor-pointer"
        >
          <div className="flex items-center space-x-3">
            <div className="bg-green-50 dark:bg-green-900/30 p-2 sm:p-2.5 rounded-lg shrink-0">
              <BarChart2 className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-xs text-gray-500 dark:text-gray-200 font-medium">Underperform</p>
              <p className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white">{stats.underperform}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ACWR Workload Monitoring Widget for Medis */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h3 className="text-sm sm:text-base font-bold text-gray-900 dark:text-white">Pantauan Beban Kerja & Rasio ACWR Tim</h3>
          </div>
          <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">Manajemen Beban & Pencegahan Cedera</span>
        </div>

        {(() => {
          const activeWorkloadAthletes = acwrSummary.filter(a => (a.acute_load > 0 || a.chronic_load > 0) && a.has_records);

          return (
            <>
              {activeWorkloadAthletes.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-4 p-2.5 sm:p-3 bg-gray-50 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-slate-700 text-[11px] sm:text-xs font-bold">
                  <span className="text-gray-500 dark:text-gray-400 mr-1">Status Skuad:</span>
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
                    Kurang Beban: {activeWorkloadAthletes.filter(a => a.acwr < 0.8).length}
                  </span>
                </div>
              )}

              {activeWorkloadAthletes.length === 0 ? (
                <div className="p-6 text-center bg-gray-50 dark:bg-slate-900/50 rounded-xl border border-dashed border-gray-200 dark:border-slate-700 text-xs text-gray-500">
                  Belum ada catatan beban latihan aktif di tim ini. Klik <span className="font-bold text-blue-600">Catat Beban Latihan Tim</span> di atas untuk menambahkan sesi (atlet dengan beban 0 tidak ditampilkan).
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
                            navigate(`/dashboard/athletes/${item.athlete_id}-${item.name.toLowerCase().replace(/\s+/g, '-')}`);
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
                          {/* Selesaikan Latihan (Medis & Coach) */}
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
                              title="Tandai latihan telah selesai"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Selesai
                            </button>
                          ) : (
                            <span className="text-[10px] text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/40 rounded-lg px-2 py-0.5 font-bold">
                              ✓ Tuntas
                            </span>
                          )}

                          {/* Hapus Latihan (Medis Exclusive) */}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              workloadAPI.delete(item.athlete_id)
                                .then(() => {
                                    refetchAcwr();
                                    addToast('Beban latihan berhasil dihapus', 'success');
                                })
                                .catch(() => addToast('Gagal menghapus beban latihan', 'error'));
                            }}
                            className="text-[11px] text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-lg px-2.5 py-1 font-bold transition-all shadow-sm"
                            title="Hapus beban latihan atlet ini"
                          >
                            Hapus
                          </button>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Status Atlet (Progress Bars) */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-6">Status Atlet</h2>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-600 dark:text-gray-200">Prima</span>
                <span className="font-bold text-gray-900 dark:text-white">{statusCounts.Prima}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-green-500 h-2 rounded-full"
                  style={{ width: `${(statusCounts.Prima / maxStatus) * 100}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-600 dark:text-gray-200">Fit</span>
                <span className="font-bold text-gray-900 dark:text-white">{statusCounts.Fit}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full"
                  style={{ width: `${(statusCounts.Fit / maxStatus) * 100}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-600 dark:text-gray-200">Underperform</span>
                <span className="font-bold text-gray-900 dark:text-white">{statusCounts.Underperform}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-orange-400 h-2 rounded-full"
                  style={{ width: `${(statusCounts.Underperform / maxStatus) * 100}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-600 dark:text-gray-200">Rehabilitasi</span>
                <span className="font-bold text-gray-900 dark:text-white">{statusCounts.Rehabilitasi}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-yellow-400 h-2 rounded-full"
                  style={{ width: `${(statusCounts.Rehabilitasi / maxStatus) * 100}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-gray-600 dark:text-gray-200">Cedera</span>
                <span className="font-bold text-gray-900 dark:text-white">{statusCounts.Cedera}</span>
              </div>
              <div className="w-full bg-gray-100 dark:bg-slate-700 rounded-full h-2">
                <div
                  className="bg-red-500 h-2 rounded-full"
                  style={{ width: `${(statusCounts.Cedera / maxStatus) * 100}%` }}
                ></div>
              </div>
            </div>
          </div>
        </div>

        {/* Peringatan / Alerts */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
          <h2 className="text-sm font-bold text-gray-900 dark:text-white mb-6">Peringatan</h2>
          <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
            {alerts && alerts.length > 0 ? alerts.map((alert, idx) => {
              const colors = ALERT_COLORS[alert.type] || ALERT_COLORS.blue;
              return (
              <div key={idx} className={`${colors.container} border rounded-xl overflow-hidden`}>
                <div 
                  className="p-3 flex items-start space-x-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
                  onClick={() => toggleAlert(idx)}
                >
                  <div className={`${colors.dot} w-2 h-2 rounded-full mt-1.5 flex-shrink-0`}></div>
                  <div className="flex-1">
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{alert.title}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-200 mt-0.5">{alert.subtitle}</p>
                  </div>
                  <div className={`${colors.text} mt-1`}>
                    {expandedAlert === idx ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                </div>
                
                {expandedAlert === idx && alert.athletes && alert.athletes.length > 0 && (
                  <div className="px-3 pb-3 pt-1 border-t border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800/50">
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2 mt-1">Daftar Atlet:</p>
                    <div className="space-y-1.5">
                      {alert.athletes.map(ath => (
                        <Link 
                          key={ath.id} 
                          to="/dashboard/athletes"
                          state={{ selectedAthleteId: ath.id }}
                          className="flex items-center justify-between p-2 rounded-lg bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500 hover:shadow-sm transition-all group"
                        >
                          <span className="text-xs font-bold text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{ath.name}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 bg-gray-100 dark:bg-slate-700 rounded text-gray-600 dark:text-gray-200">Skor: {ath.value}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}) : (
              <div className="text-center py-4 text-gray-500 dark:text-gray-200 text-sm">
                Tidak ada peringatan saat ini.
              </div>
            )}
          </div>
        </div>

        {/* DSS Analisis Risiko Cedera */}
        <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">DSS Analisis Risiko Cedera & Kelelahan</h2>
              <p className="text-xs text-gray-500 dark:text-gray-200 mt-1">
                Sistem pendukung keputusan untuk mendeteksi atlet dengan risiko cedera tinggi berdasarkan SPK dan status terkini.
              </p>
            </div>
            <div className="p-2 bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-lg">
              <ShieldAlert className="w-5 h-5" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(() => {
              const highRiskAthletes = athletes.filter(a => a.status === "Underperform" || a.status === "Cedera" || a.status === "Rehabilitasi");
              return highRiskAthletes.length > 0 ? (
                highRiskAthletes.map(ath => (
                  <div key={ath.id} className="border border-red-100 dark:border-red-900/30 bg-red-50 dark:bg-red-900/30 dark:bg-red-900/20 p-4 rounded-xl flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-gray-900 dark:text-white">{ath.name}</span>
                      <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${
                        ath.status === 'Cedera' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' :
                        ath.status === 'Rehabilitasi' ? 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400' :
                        'bg-orange-100 dark:bg-orange-900/30 text-orange-700'
                      }`}>
                        {ath.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-200 mb-3">
                      Posisi: <strong className="text-gray-900 dark:text-white">{ath.position}</strong>
                    </p>
                  </div>
                  <div className="bg-white dark:bg-slate-800 p-2 rounded border border-red-50 text-[11px] text-gray-600 dark:text-gray-200 space-y-1">
                    <p>• {ath.status === 'Cedera' ? 'Butuh penanganan medis segera' : ath.status === 'Rehabilitasi' ? 'Dalam masa pemulihan khusus' : 'Kondisi fisik menurun, risiko kelelahan tinggi'}</p>
                    <p>• Rekomendasi: {ath.status === 'Underperform' ? 'Kurangi intensitas latihan, perbanyak istirahat' : 'Lanjutkan program terapi medis'}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full text-center py-8 text-gray-500 dark:text-gray-200 text-sm bg-gray-50 dark:bg-slate-900 rounded-xl border border-dashed border-gray-200 dark:border-slate-600">
                <Sun className="w-8 h-8 mx-auto text-green-400 mb-2" />
                Tidak ada atlet dengan risiko tinggi saat ini.
              </div>
            );})()}
          </div>
        </div>
      </div>

      <ExecutiveReportModal
        isOpen={isExecutiveReportOpen}
        onClose={() => setIsExecutiveReportOpen(false)}
        athletes={athletes || []}
      />

      <WorkloadModal
        isOpen={isWorkloadModalOpen}
        onClose={() => setIsWorkloadModalOpen(false)}
        onSuccess={() => {
          refetchAcwr();
          addToast("Workload beban latihan berhasil dicatat!", "success");
        }}
      />
    </div>
  );
}
