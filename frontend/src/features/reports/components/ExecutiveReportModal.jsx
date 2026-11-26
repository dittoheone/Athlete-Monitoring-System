import { useState } from "react";
import { X, FileText, Download, FileSpreadsheet, ShieldAlert, Activity, CheckCircle2, AlertTriangle, HelpCircle, Building2, Calendar } from "lucide-react";
import { generateExecutiveReport, getAthleteACWR } from "../../../utils/executiveReportGenerator";
import { useToast } from "../../../hooks/useToast";

export default function ExecutiveReportModal({ isOpen, onClose, athletes = [] }) {
  const { addToast } = useToast();
  const [format, setFormat] = useState("pdf");
  const [clubName, setClubName] = useState("Klub Sepak Bola Profesional AMS");
  const [season, setSeason] = useState("Musim Kompetisi 2026/2027");
  const [showACWRInfo, setShowACWRInfo] = useState(false);

  if (!isOpen) return null;

  // Calculate quick stats for preview
  const totalAthletes = athletes.length || 1;
  const primaCount = athletes.filter(a => a.status === "Prima").length;
  const fitCount = athletes.filter(a => a.status === "Fit").length;
  const underperformCount = athletes.filter(a => a.status === "Underperform").length;
  const rehabCount = athletes.filter(a => a.status === "Rehabilitasi").length;
  const injuryCount = athletes.filter(a => a.status === "Cedera").length;
  const readyPercentage = Math.round(((primaCount + fitCount) / totalAthletes) * 100);

  const riskWatchList = athletes.map(ath => {
    const acwr = getAthleteACWR(ath);
    return { ...ath, acwr };
  }).filter(ath => ath.acwr > 1.3 || ath.acwr < 0.8 || ["Cedera", "Rehabilitasi", "Underperform"].includes(ath.status));

  const handleGenerate = () => {
    try {
      generateExecutiveReport({
        athletes,
        format,
        clubName,
        season
      });
      addToast(`Laporan Eksekutif berformat ${format.toUpperCase()} berhasil diunduh!`, "success");
      onClose();
    } catch (err) {
      console.error("Report generation error:", err);
      addToast("Gagal membuat laporan eksekutif", "error");
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-gray-100 dark:border-slate-700">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white flex justify-between items-center relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-blue-500/10 rounded-full blur-2xl"></div>
          <div className="flex items-center gap-3 relative z-10">
            <div className="p-3 rounded-2xl bg-white/10 text-white shadow-inner">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-blue-300">Generator Eksekutif Direksi</span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/30 text-white text-[10px] font-black uppercase">
                  Lanskap & Bersih
                </span>
              </div>
              <h2 className="text-lg font-black mt-0.5">Laporan Evaluasi Skuad & Zona Merah ACWR</h2>
              <p className="text-xs text-blue-200">Struktur analitik holistik dengan penamaan label kolom bersih tanpa tanda kurung</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors relative z-10">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Settings Customization */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-gray-100 dark:border-slate-700">
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                <span>Nama Klub / Institusi (Kop Laporan)</span>
              </label>
              <input
                type="text"
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Periode / Musim Kompetisi</span>
              </label>
              <input
                type="text"
                value={season}
                onChange={(e) => setSeason(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-gray-300 dark:border-slate-600 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 dark:text-white"
              />
            </div>
          </div>

          {/* Format Selector */}
          <div>
            <label className="block text-xs font-black text-gray-900 dark:text-white mb-2">Pilih Format Unduhan:</label>
            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setFormat("pdf")}
                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                  format === "pdf"
                    ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 text-blue-700 dark:text-blue-300 shadow-sm"
                    : "border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:border-blue-300"
                }`}
              >
                <div className={`p-2.5 rounded-xl ${format === "pdf" ? "bg-blue-600 text-white" : "bg-gray-100 dark:bg-slate-700 text-gray-500"}`}>
                  <FileText className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-black">Dokumen PDF Lanskap (A4)</h4>
                  <p className="text-[11px] opacity-80 leading-tight">Desain korporat dengan Kop Surat resmi & styling tabel profesional</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setFormat("xlsx")}
                className={`p-4 rounded-2xl border-2 flex items-center gap-3 transition-all ${
                  format === "xlsx"
                    ? "border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 shadow-sm"
                    : "border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-gray-600 dark:text-gray-400 hover:border-emerald-300"
                }`}
              >
                <div className={`p-2.5 rounded-xl ${format === "xlsx" ? "bg-emerald-600 text-white" : "bg-gray-100 dark:bg-slate-700 text-gray-500"}`}>
                  <FileSpreadsheet className="w-6 h-6" />
                </div>
                <div className="text-left">
                  <h4 className="text-sm font-black">Workbook Excel (.xlsx)</h4>
                  <p className="text-[11px] opacity-80 leading-tight">Multi-worksheet (Ringkasan KPI & Data Skuad Bersih tanpa kurung)</p>
                </div>
              </button>
            </div>
          </div>

          {/* ACWR Explanation Toggle Box */}
          <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/60">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
                <h4 className="text-xs font-black text-blue-900 dark:text-blue-300">
                  Apa itu Analisis ACWR & Mengapa Penting untuk Direksi/Pelatih?
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowACWRInfo(!showACWRInfo)}
                className="text-xs font-bold text-blue-600 dark:text-blue-400 underline shrink-0"
              >
                {showACWRInfo ? "Sembunyikan" : "Pelajari Penjelasan"}
              </button>
            </div>

            {showACWRInfo && (
              <div className="mt-3 text-xs text-blue-900 dark:text-blue-200 space-y-2 pt-3 border-t border-blue-200/60 dark:border-blue-800/40 leading-relaxed">
                <p>
                  <strong>ACWR (Acute:Chronic Workload Ratio)</strong> adalah metrik ilmu keolahragaan modern yang membandingkan beban kerja intensif atlet dalam <strong>7 hari terakhir (Acute)</strong> dengan kebugaran kronis rata-rata selama <strong>28 hari (Chronic)</strong>.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                    <span className="text-[10px] font-black text-emerald-600 uppercase">🟢 Zona Aman (0.8 - 1.3)</span>
                    <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">Adaptasi latihan optimal, risiko cedera paling rendah dalam skuad.</p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-amber-200 dark:border-amber-800">
                    <span className="text-[10px] font-black text-amber-600 uppercase">🟡 Waspada (1.3 - 1.5)</span>
                    <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">Began tinggi, pantau keluhan nyeri otot & kurangi sesi sprint ekstrem.</p>
                  </div>
                  <div className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-red-200 dark:border-red-800">
                    <span className="text-[10px] font-black text-red-600 uppercase">🔴 Zona Merah (&gt; 1.5)</span>
                    <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">Risiko cedera melonjak hingga 4x lipat! Volume latihan harus dipotong segera.</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Preview Cards */}
          <div>
            <h4 className="text-xs font-black text-gray-900 dark:text-white mb-3">Pratinjau Ringkasan Laporan Skuad:</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/50">
                <span className="text-[10px] font-black text-emerald-600 uppercase block">Siap Bertanding</span>
                <span className="text-2xl font-black text-gray-900 dark:text-white mt-1 block">{readyPercentage}%</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400">{primaCount + fitCount} dari {totalAthletes} Atlet</span>
              </div>
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50">
                <span className="text-[10px] font-black text-amber-600 uppercase block">Dalam Pantauan</span>
                <span className="text-2xl font-black text-gray-900 dark:text-white mt-1 block">{underperformCount}</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400">Butuh penyesuaian</span>
              </div>
              <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/50">
                <span className="text-[10px] font-black text-blue-600 uppercase block">Rehab Medis</span>
                <span className="text-2xl font-black text-gray-900 dark:text-white mt-1 block">{rehabCount}</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400">Protokol RTP 5 Tahap</span>
              </div>
              <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/50">
                <span className="text-[10px] font-black text-red-600 uppercase block">Cedera Aktif</span>
                <span className="text-2xl font-black text-gray-900 dark:text-white mt-1 block">{injuryCount}</span>
                <span className="text-[11px] text-gray-500 dark:text-gray-400">Tidak bisa main</span>
              </div>
            </div>
          </div>

          {/* Risk Watch Preview */}
          {riskWatchList.length > 0 && (
            <div className="p-4 rounded-2xl bg-red-50/50 dark:bg-red-950/10 border border-red-200 dark:border-red-800/40">
              <h4 className="text-xs font-black text-red-700 dark:text-red-400 flex items-center gap-1.5 mb-2">
                <ShieldAlert className="w-4 h-4" />
                <span>Terdeteksi {riskWatchList.length} Atlet Dalam Sorotan Risiko & Zona Merah (Masuk di Laporan):</span>
              </h4>
              <div className="flex flex-wrap gap-2">
                {riskWatchList.slice(0, 6).map((ath) => (
                  <span key={ath.id} className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-red-200 dark:border-red-800 text-xs font-bold text-gray-800 dark:text-gray-200 shadow-sm flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    <span>{ath.name} ({ath.acwr > 1.3 ? `ACWR ${ath.acwr}` : ath.status})</span>
                  </span>
                ))}
                {riskWatchList.length > 6 && (
                  <span className="px-2.5 py-1 rounded-lg bg-red-100 text-red-700 font-bold text-xs">
                    +{riskWatchList.length - 6} lainnya...
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 dark:bg-slate-900 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-800 dark:text-gray-200 font-bold text-xs rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            onClick={handleGenerate}
            className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Laporan Eksekutif ({format.toUpperCase()})</span>
          </button>
        </div>
      </div>
    </div>
  );
}
