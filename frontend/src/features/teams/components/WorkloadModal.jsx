import { useState, useEffect } from "react";
import { workloadAPI, athleteAPI } from "../../../services/api";
import { X, Activity, CheckCircle, AlertTriangle } from "lucide-react";
import { useAuth } from "../../../context/AuthContexts";

export default function WorkloadModal({ isOpen, onClose, onSuccess }) {
  const { activeTeamId } = useAuth();
  const [athletes, setAthletes] = useState([]);
  const [selectedAthletes, setSelectedAthletes] = useState([]);
  const [selectAll, setSelectAll] = useState(true);
  
  const [duration, setDuration] = useState(90);
  const [rpe, setRpe] = useState(6);
  const [sessionType, setSessionType] = useState("Latihan Fisik");
  const [notes, setNotes] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      fetchAthletes();
    }
  }, [isOpen, activeTeamId]);

  const fetchAthletes = async () => {
    try {
      const res = await athleteAPI.getAll();
      const list = res.data || [];
      setAthletes(list);
      setSelectedAthletes(list.map(a => a.id));
      setSelectAll(true);
    } catch (err) {
      console.error("Gagal memuat atlet:", err);
    }
  };

  const handleToggleAthlete = (id) => {
    if (selectedAthletes.includes(id)) {
      const updated = selectedAthletes.filter(item => item !== id);
      setSelectedAthletes(updated);
      setSelectAll(updated.length === athletes.length);
    } else {
      const updated = [...selectedAthletes, id];
      setSelectedAthletes(updated);
      setSelectAll(updated.length === athletes.length);
    }
  };

  const handleToggleSelectAll = () => {
    if (selectAll) {
      setSelectedAthletes([]);
      setSelectAll(false);
    } else {
      setSelectedAthletes(athletes.map(a => a.id));
      setSelectAll(true);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedAthletes.length === 0) {
      setError("Pilih minimal satu atlet.");
      return;
    }

    setLoading(true);
    setError("");

    const payload = selectedAthletes.map(id => ({
      athlete_id: id,
      team_id: activeTeamId,
      date: new Date().toISOString().split("T")[0],
      duration_minutes: Number(duration),
      rpe: Number(rpe),
      session_type: sessionType,
      notes: notes || `Catatan sRPE: ${sessionType}`
    }));

    try {
      await workloadAPI.create(payload);
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || "Gagal mencatat workload.");
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const calculatedLoad = duration * rpe;
  let intensityZone = "Sedang / Optimal";
  let intensityColor = "text-green-600 bg-green-50 dark:bg-green-900/30 dark:text-green-300 border-green-200";
  if (rpe >= 8 || calculatedLoad >= 800) {
    intensityZone = "Tinggi / Hard";
    intensityColor = "text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-300 border-red-200";
  } else if (rpe <= 4 || calculatedLoad <= 400) {
    intensityZone = "Ringan / Recovery";
    intensityColor = "text-blue-600 bg-blue-50 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200";
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-sans">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-slate-700 w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-500/10 text-blue-600 rounded-xl shrink-0">
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">Catat Beban Latihan Tim</h3>
              <p className="text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">Kalkulasi beban sesi untuk analisis rasio risiko cedera</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6 flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-xs flex items-center gap-2 font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Session Parameters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Durasi Latihan dalam Menit</label>
              <input
                type="number"
                min="10"
                max="300"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-bold focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Jenis Sesi</label>
              <select
                value={sessionType}
                onChange={(e) => setSessionType(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500"
              >
                <option value="Latihan Fisik">Latihan Fisik & Kondisi</option>
                <option value="Taktikal">Latihan Taktikal / Teknikal</option>
                <option value="Pertandingan">Pertandingan Resmi / Uji Coba</option>
                <option value="Pemulihan">Sesi Pemulihan (Recovery)</option>
              </select>
            </div>
          </div>

          {/* RPE Slider */}
          <div className="bg-gray-50 dark:bg-slate-900/40 p-4 rounded-xl border border-gray-100 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">Tingkat Kelelahan Skala 1 hingga 10</label>
              <span className="px-2.5 py-0.5 rounded text-xs font-bold bg-blue-600 text-white shadow-sm">
                Skala : {rpe}
              </span>
            </div>
            
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={rpe}
              onChange={(e) => setRpe(e.target.value)}
              className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
            
            <div className="flex justify-between text-[10px] text-gray-400 font-bold px-1">
              <span>1 - Sangat Ringan</span>
              <span>5 - Sedang</span>
              <span>10 - Maksimal Habis-habisan</span>
            </div>
          </div>

          {/* Workload Preview */}
          <div className={`p-4 rounded-xl border flex items-center justify-between ${intensityColor}`}>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">Skor Beban Sesi Latihan</p>
              <p className="text-2xl font-black">{calculatedLoad} <span className="text-xs font-normal opacity-75">Satuan Beban AU</span></p>
            </div>
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">Klasifikasi Intensitas</p>
              <p className="text-sm font-bold">{intensityZone}</p>
            </div>
          </div>

          {/* Athlete Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-gray-700 dark:text-gray-300">Pilih Atlet Skuad ({selectedAthletes.length} terpilih)</label>
              <button
                type="button"
                onClick={handleToggleSelectAll}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {selectAll ? "Batal Pilih Semua" : "Pilih Semua"}
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto border border-gray-200 dark:border-slate-700 rounded-xl divide-y divide-gray-100 dark:divide-slate-700/60 bg-white dark:bg-slate-900">
              {athletes.length === 0 ? (
                <p className="p-4 text-center text-xs text-gray-400">Tidak ada atlet di tim ini.</p>
              ) : (
                athletes.map(a => (
                  <label key={a.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors">
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={selectedAthletes.includes(a.id)}
                        onChange={() => handleToggleAthlete(a.id)}
                        className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                      />
                      <span className="text-xs font-bold text-gray-800 dark:text-gray-200">{a.name}</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100 dark:bg-slate-800 text-gray-500">{a.position}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || selectedAthletes.length === 0}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shadow-md hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle className="w-4 h-4" />
              {loading ? "Mencatat..." : `Simpan Workload (${selectedAthletes.length} Atlet)`}
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
