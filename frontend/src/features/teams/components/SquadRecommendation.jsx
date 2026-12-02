import { useState } from "react";
import { dashboardAPI } from "../../../services/api";
import { Users, Star, ArrowRight, Shield, Activity, TrendingUp, Download } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { generatePDFReport } from "../../../utils/pdfGenerator";
import { useToast } from "../../../hooks/useToast";

const FORMATIONS = {
  "4-3-3": { Goalkeeper: 1, Defender: 4, Midfielder: 3, Striker: 3 },
  "4-4-2": { Goalkeeper: 1, Defender: 4, Midfielder: 4, Striker: 2 },
  "3-5-2": { Goalkeeper: 1, Defender: 3, Midfielder: 5, Striker: 2 }
};

export default function SquadRecommendation() {
  const [formation, setFormation] = useState("4-3-3");
  const navigate = useNavigate();
  const { addToast } = useToast();

  const { data: overview, isLoading } = useQuery({
    queryKey: ['teamOverview'],
    queryFn: () => dashboardAPI.getTeamOverview().then(res => res.data)
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="bg-white dark:bg-slate-800 h-96 rounded-2xl animate-pulse"></div>
      </div>
    );
  }

  const athletes = overview?.athletes || [];
  
  // Sort by SPK score descending
  const sortedAthletes = [...athletes].sort((a, b) => (b.spkScore || 0) - (a.spkScore || 0));

  const req = FORMATIONS[formation];
  
  // Build recommended squad
  const squad = {
    Goalkeeper: [],
    Defender: [],
    Midfielder: [],
    Striker: []
  };

  const reserves = [];

  sortedAthletes.forEach(athlete => {
    if (athlete.status === "Cedera" || athlete.status === "Rehabilitasi") {
      reserves.push(athlete);
      return;
    }

    if (squad[athlete.position]?.length < req[athlete.position]) {
      squad[athlete.position].push(athlete);
    } else {
      reserves.push(athlete);
    }
  });

  const positionsOrder = ["Striker", "Midfielder", "Defender", "Goalkeeper"];

  const handleExportPDF = () => {
    const columns = [
      { header: "Posisi", dataKey: "position" },
      { header: "Nama Atlet", dataKey: "name" },
      { header: "Skor SPK", dataKey: "spk" },
      { header: "Status Medis", dataKey: "status" },
      { header: "Kategori Skuad", dataKey: "category" }
    ];

    const data = [];
    positionsOrder.forEach(pos => {
      squad[pos].forEach(a => {
        data.push({
          position: a.position,
          name: a.name,
          spk: a.spkScore ? parseFloat(a.spkScore).toFixed(1) : "0.0",
          status: a.status || "Fit",
          category: "Starting XI"
        });
      });
    });

    reserves.forEach(a => {
      data.push({
        position: a.position,
        name: a.name,
        spk: a.spkScore ? parseFloat(a.spkScore).toFixed(1) : "0.0",
        status: a.status || "Fit",
        category: "Pemain Cadangan"
      });
    });

    generatePDFReport(`Laporan Rekomendasi Skuad Formasi ${formation}`, columns, data, `Starting_XI_${formation}_AMS.pdf`);
    addToast("Laporan SPK Starting XI berhasil diunduh!", "success");
  };

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Rekomendasi Skuad</h1>
          <p className="text-sm text-gray-500 dark:text-gray-200 mt-1">Sistem rekomendasi Starting XI berbasis algoritma SPK.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="flex items-center space-x-3 bg-white dark:bg-slate-800 p-2 rounded-xl border border-gray-200 dark:border-slate-600 shadow-sm">
            <span className="text-sm font-semibold text-gray-600 dark:text-gray-200 pl-2">Formasi:</span>
            <select 
              value={formation}
              onChange={(e) => setFormation(e.target.value)}
              className="bg-gray-50 dark:bg-slate-900 border-none text-gray-900 dark:text-white text-sm rounded-lg focus:ring-0 cursor-pointer font-bold dark:border-slate-600"
            >
              {Object.keys(FORMATIONS).map(f => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleExportPDF}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-md hover:shadow-lg transition-all"
          >
            <Download className="w-4 h-4" />
            Unduh Laporan SPK
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Pitch / Lineup View */}
        <div className="lg:col-span-2 bg-green-600 rounded-3xl p-6 shadow-inner relative overflow-hidden flex flex-col justify-between" style={{ minHeight: '600px', backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 48px, rgba(255,255,255,0.05) 48px, rgba(255,255,255,0.05) 96px)' }}>
          {/* Pitch markings */}
          <div className="absolute inset-0 border-4 border-white/20 m-6 rounded-lg pointer-events-none"></div>
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 border-4 border-t-0 border-white/20 rounded-b-lg pointer-events-none"></div>
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-48 h-24 border-4 border-b-0 border-white/20 rounded-t-lg pointer-events-none"></div>
          <div className="absolute top-1/2 left-0 w-full border-t-4 border-white/20 pointer-events-none"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border-4 border-white/20 rounded-full pointer-events-none"></div>

          {positionsOrder.map((pos) => (
            <div key={pos} className="flex justify-center items-center w-full gap-4 sm:gap-8 z-10 my-4">
              {squad[pos].map((athlete, idx) => (
                <div 
                  key={athlete.id} 
                  onClick={() => navigate(`/dashboard/athletes/${athlete.id}-${athlete.name.toLowerCase().replace(/\s+/g, '-')}`)}
                  className="group flex flex-col items-center cursor-pointer transition-transform hover:scale-105"
                >
                  <div className={`w-12 h-12 rounded-full border-2 flex items-center justify-center font-bold text-lg shadow-lg mb-2 relative
                    ${athlete.status === 'Prima' ? 'bg-blue-600 border-blue-200 text-white' : 
                      athlete.status === 'Fit' ? 'bg-green-500 border-green-200 text-white' : 
                      'bg-yellow-500 border-yellow-200 text-white'}`}
                  >
                    {athlete.name.charAt(0)}
                    <div className="absolute -top-2 -right-2 bg-indigo-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm border border-indigo-400">
                      {athlete.spkScore}
                    </div>
                  </div>
                  <div className="bg-gray-900/80 backdrop-blur-sm px-3 py-1 rounded-full text-white text-xs font-bold shadow-sm whitespace-nowrap">
                    {athlete.name.split(' ')[0]}
                  </div>
                </div>
              ))}
              {/* Fill empty spots if not enough players */}
              {Array.from({ length: req[pos] - squad[pos].length }).map((_, i) => (
                <div key={`empty-${pos}-${i}`} className="flex flex-col items-center opacity-50 z-10">
                  <div className="w-12 h-12 rounded-full border-2 border-dashed border-white/50 bg-black/10 flex items-center justify-center mb-2">
                    <Users className="w-5 h-5 text-white/50" />
                  </div>
                  <div className="bg-black/20 px-3 py-1 rounded-full text-white/50 text-xs font-bold">N/A</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Details & Reserves */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-slate-700">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center mb-4">
              <TrendingUp className="w-5 h-5 mr-2 text-blue-600 dark:text-blue-400" />
              Statistik Skuad Utama
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 bg-blue-50 dark:bg-blue-900/50 rounded-xl border border-blue-100">
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-200">Rata-rata SPK</span>
                <span className="text-lg font-bold text-blue-700 dark:text-blue-400">
                  {(Object.values(squad).flat().reduce((acc, curr) => acc + (curr.spkScore || 0), 0) / 11).toFixed(1)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/50 rounded-xl border border-green-100">
                <span className="text-sm font-semibold text-gray-600 dark:text-gray-200">Kesiapan Tim</span>
                <span className="text-sm font-bold text-green-700 dark:text-green-400">Optimal</span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden flex flex-col max-h-[400px]">
            <div className="p-5 border-b border-gray-100 dark:border-slate-700">
              <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center">
                <Shield className="w-4 h-4 mr-2 text-gray-500 dark:text-gray-200" />
                Pemain Cadangan
              </h3>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {reserves.slice(0, 10).map(reserve => (
                <div key={reserve.id} className="flex justify-between items-center p-3 hover:bg-gray-50 dark:bg-slate-900 rounded-xl transition-colors border border-transparent hover:border-gray-100 dark:border-slate-700">
                  <div>
                    <p className="text-sm font-bold text-gray-900 dark:text-white">{reserve.name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-200">{reserve.position}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{reserve.spkScore}</p>
                    <p className={`text-[10px] font-bold uppercase ${reserve.status === 'Cedera' ? 'text-red-500 dark:text-red-400' : 'text-gray-400'}`}>
                      {reserve.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
