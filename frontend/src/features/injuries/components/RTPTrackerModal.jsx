import { useState, useEffect } from "react";
import { X, CheckCircle2, CircleDot, Lock, ShieldAlert, Activity, Award, UserCheck, AlertCircle, FileText } from "lucide-react";
import axios from "axios";
import { useAuth } from "../../../context/AuthContexts";
import { useToast } from "../../../hooks/useToast";

export default function RTPTrackerModal({ injuryId, athleteName, onClose, onUpdate }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [protocol, setProtocol] = useState(null);
  const [loading, setLoading] = useState(true);
  const [signoffNotes, setSignoffNotes] = useState({});
  const [submittingId, setSubmittingId] = useState(null);

  const fetchProtocol = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem("token");
      const res = await axios.get(`/api/rtp/injury/${injuryId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProtocol(res.data);
    } catch (err) {
      console.error("Failed to load RTP Protocol:", err);
      addToast("Gagal memuat protokol RTP atau belum diinisialisasi", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (injuryId) fetchProtocol();
  }, [injuryId]);

  const handleSignOff = async (milestone) => {
    try {
      setSubmittingId(milestone.id);
      const token = localStorage.getItem("token");
      const res = await axios.put(
        `/api/rtp/milestone/${milestone.id}/signoff`,
        { notes: signoffNotes[milestone.id] || "" },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      addToast(`Tahap ${milestone.stage_number} berhasil disetujui secara klinis!`, "success");
      await fetchProtocol();
      if (onUpdate) onUpdate();
    } catch (err) {
      console.error("Sign-off error:", err);
      addToast(err.response?.data?.error || "Gagal melakukan sign-off medis", "error");
    } finally {
      setSubmittingId(null);
    }
  };

  const getStageStatus = (milestone, currentStage, protocolStatus) => {
    if (milestone.medical_signoff || protocolStatus === "Completed") return "completed";
    if (milestone.stage_number === currentStage) return "active";
    return "locked";
  };

  const progressPercentage = protocol?.milestones 
    ? Math.round((protocol.milestones.filter(m => m.medical_signoff).length / 5) * 100)
    : 0;

  return (
    <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-gray-100 dark:border-slate-700">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex justify-between items-center relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-white/10 rounded-full blur-2xl"></div>
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-teal-100 text-xs font-bold uppercase tracking-wider mb-1">
              <Activity className="w-4 h-4 animate-pulse" />
              <span>Protokol Rehabilitasi Klinis (RTP 5 Tahap)</span>
            </div>
            <h2 className="text-xl font-black">{athleteName}</h2>
            {protocol && (
              <p className="text-xs text-teal-100 mt-1">
                Cedera: <strong className="text-white">{protocol.injury_type}</strong> ({protocol.severity_level}) • Status: <span className="underline font-bold">{protocol.status === 'Completed' ? 'Siap Bertanding 100%' : `Tahap ${protocol.current_stage} dari 5`}</span>
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors relative z-10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Bar */}
        {protocol && (
          <div className="px-6 pt-5 pb-3 bg-gray-50/80 dark:bg-slate-900/50 border-b border-gray-100 dark:border-slate-700">
            <div className="flex justify-between items-center text-xs font-bold mb-2">
              <span className="text-gray-600 dark:text-gray-300">Kemajuan Rehabilitasi Klinis</span>
              <span className="text-emerald-600 dark:text-emerald-400 font-black text-sm">{progressPercentage}%</span>
            </div>
            <div className="w-full h-3 bg-gray-200 dark:bg-slate-700 rounded-full overflow-hidden p-0.5">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-500 shadow-sm"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
          </div>
        )}

        {/* Body / Milestones */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {loading ? (
            <div className="py-16 text-center text-gray-400 font-bold text-sm animate-pulse flex flex-col items-center">
              <Activity className="w-8 h-8 mb-3 animate-spin text-teal-500" />
              Memuat data protokol rehabilitasi RTP...
            </div>
          ) : !protocol ? (
            <div className="py-16 text-center text-gray-400 font-bold text-sm">
              Protokol RTP belum tersedia untuk cedera ini.
            </div>
          ) : (
            protocol.milestones?.map((ms) => {
              const status = getStageStatus(ms, protocol.current_stage, protocol.status);
              return (
                <div
                  key={ms.id}
                  className={`p-5 rounded-2xl border transition-all relative overflow-hidden ${
                    status === "completed"
                      ? "bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60"
                      : status === "active"
                      ? "bg-white dark:bg-slate-800 border-2 border-teal-500 shadow-lg shadow-teal-500/10 ring-4 ring-teal-500/5"
                      : "bg-gray-50/60 dark:bg-slate-900/40 border-gray-200 dark:border-slate-700/60 opacity-70"
                  }`}
                >
                  {/* Status Ribbon/Icon */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-sm shrink-0 shadow-sm ${
                          status === "completed"
                            ? "bg-emerald-500 text-white shadow-emerald-500/20"
                            : status === "active"
                            ? "bg-teal-600 text-white shadow-teal-600/30 animate-bounce"
                            : "bg-gray-200 dark:bg-slate-700 text-gray-500 dark:text-gray-400"
                        }`}
                      >
                        {status === "completed" ? <CheckCircle2 className="w-6 h-6" /> : status === "active" ? <CircleDot className="w-6 h-6 animate-spin" /> : <Lock className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-teal-600 dark:text-teal-400">
                            Tahap {ms.stage_number}
                          </span>
                          {status === "active" && (
                            <span className="px-2 py-0.5 rounded-full bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300 text-[10px] font-black tracking-wide uppercase animate-pulse">
                              Sedang Berjalan
                            </span>
                          )}
                          {status === "completed" && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-black tracking-wide uppercase">
                              Lulus Klinis
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-black text-gray-900 dark:text-white mt-0.5">
                          {ms.stage_name}
                        </h4>
                        <p className="text-xs text-gray-600 dark:text-gray-300 mt-1 leading-relaxed">
                          {ms.criteria_description}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Sign-off Info if Completed */}
                  {ms.medical_signoff && (
                    <div className="mt-4 pt-3 border-t border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-100/40 dark:bg-emerald-900/30 px-3.5 py-2 rounded-xl">
                      <div className="flex items-center gap-2 font-bold">
                        <UserCheck className="w-4 h-4 text-emerald-600" />
                        <span>Disetujui oleh: {ms.signed_by_name || "Tim Medis"}</span>
                      </div>
                      <span className="font-medium text-[11px]">
                        {ms.medical_signoff_at ? new Date(ms.medical_signoff_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "-"}
                      </span>
                    </div>
                  )}

                  {/* Sign-off Action Box (Only for Active stage & Medical user) */}
                  {status === "active" && user?.role === "medis" && !ms.medical_signoff && (
                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-slate-700 bg-teal-50/50 dark:bg-teal-950/20 -mx-5 -mb-5 p-5 rounded-b-2xl">
                      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                        <div className="flex-1 relative">
                          <FileText className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-teal-600" />
                          <input
                            type="text"
                            placeholder="Catatan klinis (misal: Nyeri hilang total, tes VO2 Max aman)..."
                            value={signoffNotes[ms.id] || ""}
                            onChange={(e) => setSignoffNotes({ ...signoffNotes, [ms.id]: e.target.value })}
                            className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-teal-500 text-gray-900 dark:text-white font-medium"
                          />
                        </div>
                        <button
                          onClick={() => handleSignOff(ms)}
                          disabled={submittingId === ms.id}
                          className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white font-black text-xs rounded-xl shadow-md shadow-teal-500/20 flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50 shrink-0"
                        >
                          <Award className="w-4 h-4" />
                          <span>{submittingId === ms.id ? "Memproses..." : "Sign-Off Klinis Medis"}</span>
                        </button>
                      </div>
                      <p className="text-[10px] text-teal-700 dark:text-teal-400 font-bold mt-2 flex items-center gap-1">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Persetujuan ini secara otomatis memajukan atlet ke tahap berikutnya atau memverifikasi kesiapan bertanding.
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 dark:bg-slate-900 border-t border-gray-100 dark:border-slate-700 flex justify-between items-center text-xs">
          <span className="text-gray-500 dark:text-gray-400 font-medium">
            Protokol RTP 5 Tahap • Kendali Penuh Tim Medis
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-800 dark:text-gray-200 font-bold rounded-xl transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
