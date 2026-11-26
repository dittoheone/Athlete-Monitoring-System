import { useState } from "react";
import { athleteAPI, assessmentAPI, dashboardAPI, exerciseAPI } from "../../../services/api";
import {
  ArrowLeft,
  Calendar,
  Activity,
  FileText,
  User,
  ShieldAlert,
  Download,
  ChevronDown,
  ChevronUp,
  Target,
  Zap,
  Flame,
} from "lucide-react";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { useNavigate, useParams } from "react-router-dom";
import { generatePDFReport } from "../../../utils/pdfGenerator";
import AssessmentForm from "../../assessments/components/AssessmentForm";
import { recommendationAPI } from "../../../services/api";

import { useQuery, useQueryClient } from "@tanstack/react-query";

const statusStyles = {
  Prima: "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400",
  Fit: "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400",
  Underperform: "bg-orange-100 dark:bg-orange-900/30 text-orange-700",
  Rehabilitasi: "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400",
  Cedera: "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400",
};

export default function AthleteDetail({ athleteId: propAthleteId, onBack }) {
  const queryClient = useQueryClient();
  const { id: paramAthleteId } = useParams();
  const athleteId = propAthleteId || paramAthleteId;
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profil");
  const [isAssessmentModalOpen, setIsAssessmentModalOpen] = useState(false);
  const [expandedAssessments, setExpandedAssessments] = useState({});
  const [selectedCategory, setSelectedCategory] = useState("Fisik & BIA");

  const toggleAssessment = (id) => {
    setExpandedAssessments(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const { data: athleteRes, isLoading: loadingAthlete } = useQuery({
    queryKey: ['athlete', athleteId],
    queryFn: () => athleteAPI.getById(athleteId),
    enabled: !!athleteId
  });

  const { data: assessmentsRes, isLoading: loadingAssessments } = useQuery({
    queryKey: ['assessments', athleteId],
    queryFn: () => assessmentAPI.getByAthlete(athleteId),
    enabled: !!athleteId
  });

  const { data: performanceRes, isLoading: loadingPerformance } = useQuery({
    queryKey: ['performance', athleteId, selectedCategory],
    queryFn: () => dashboardAPI.getPerformance(athleteId, selectedCategory),
    enabled: !!athleteId && !!selectedCategory
  });

  const { data: recommendationsRes, isLoading: loadingRecommendations } = useQuery({
    queryKey: ['recommendations', athleteId, 'v2'],
    queryFn: () => recommendationAPI.getHolistic(athleteId),
    enabled: !!athleteId
  });

  const { data: physicalRes, isLoading: loadingPhysical } = useQuery({
    queryKey: ['physical', athleteId],
    queryFn: () => dashboardAPI.getPhysical(athleteId),
    enabled: !!athleteId
  });

  const { data: programsRes, isLoading: loadingPrograms } = useQuery({
    queryKey: ['programs', athleteId],
    queryFn: () => exerciseAPI.getTrainingPrograms(),
    enabled: !!athleteId
  });

  const athlete = athleteRes?.data;
  const assessments = assessmentsRes?.data || [];
  const performanceData = performanceRes?.data || [];
  const recommendations = recommendationsRes?.data || null;
  const physicalData = physicalRes?.data || null;
  const assignedPrograms = programsRes?.data ? programsRes.data.filter(p => p.athlete_id === parseInt(athleteId)) : [];
  const loading = loadingAthlete || loadingAssessments || loadingRecommendations || loadingPhysical || loadingPrograms;

  const getLatestDate = (category) => {
    if (!assessments || assessments.length === 0) return athlete?.last_assessment_date;
    const filtered = assessments.filter(a => a.metrics && a.metrics.some(m => m.metric_category === category));
    return filtered.length > 0 ? filtered[0].date : athlete?.last_assessment_date;
  };

  const handleExportPDF = () => {
    if (!athlete) return;
    
    // 1. Primary Table: Profile & SPK Status
    const profileColumns = ["Nama Atlet", "Posisi", "Status SPK", "Skor Holistik", "Skor Fisik", "Skor Mental"];
    const profileData = [[
      athlete.name,
      athlete.position,
      recommendations?.athlete?.status || athlete?.status || "Fit",
      Number(recommendations?.spkScore || 0).toFixed(1),
      Number(recommendations?.fisikScore || 0).toFixed(1),
      Number(recommendations?.mentalScore || 0).toFixed(1)
    ]];

    const extraTables = [];

    // 2. Extra Table 1: Program Penugasan Aktif
    if (assignedPrograms && assignedPrograms.length > 0) {
      const programColumns = ["Program Latihan", "Tipe", "Set x Reps", "Frekuensi", "Fokus Area"];
      const programData = assignedPrograms.map(p => [
        p.exercise_name,
        p.exercise_type,
        `${p.sets} x ${p.reps}`,
        p.frequency,
        p.focus_area || "-"
      ]);
      extraTables.push({
        title: "Program Penugasan Aktif",
        columns: programColumns,
        data: programData
      });
    }

    // 3. Extra Table 2: Hasil Assessment Terakhir (Metrics)
    if (assessments && assessments.length > 0) {
      const latest = assessments[0];
      if (latest.metrics && latest.metrics.length > 0) {
        const metricColumns = ["Kategori", "Nama Metrik", "Nilai / Skor"];
        const metricData = latest.metrics.map(m => [
          m.metric_category,
          m.metric_name,
          m.value
        ]);
        extraTables.push({
          title: `Hasil Assessment Terakhir (${new Date(latest.date).toLocaleDateString('id-ID')})`,
          columns: metricColumns,
          data: metricData
        });
      }
      
      // 4. Extra Table 3: Riwayat Log Medis
      const historyColumns = ["Tanggal", "Asesor", "Catatan Khusus"];
      const historyData = assessments.slice(0, 5).map(a => [
        new Date(a.date).toLocaleDateString('id-ID'),
        a.assessor_name || "Sistem",
        a.notes || "-"
      ]);
      extraTables.push({
        title: "Riwayat Log Medis (5 Terakhir)",
        columns: historyColumns,
        data: historyData
      });
    }

    generatePDFReport(
      `Rekam Medis: ${athlete.name}`,
      profileColumns,
      profileData,
      `rekam_medis_${athlete.name.replace(/\s+/g, "_").toLowerCase()}.pdf`,
      extraTables
    );
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="w-32 h-6 bg-gray-200 dark:bg-slate-600 rounded animate-pulse"></div>
        <div className="h-48 bg-white dark:bg-slate-800 rounded-2xl animate-pulse"></div>
      </div>
    );
  }

  if (!athlete) {
    return (
      <div className="p-4 text-red-700 dark:text-red-400 border border-red-200 rounded-lg bg-red-50 dark:bg-red-900/30">
        Athlete not found
      </div>
    );
  }


  let radarData = [
    { subject: "Kecepatan", A: 0, rawValue: "-", standardValue: "-", fullMark: 100 },
    { subject: "Kekuatan", A: 0, rawValue: "-", standardValue: "-", fullMark: 100 },
    { subject: "Daya Tahan", A: 0, rawValue: "-", standardValue: "-", fullMark: 100 },
  ];

  if (physicalData && physicalData.metrics && physicalData.metrics.length > 0) {
    radarData = physicalData.metrics.map(m => ({
      subject: m.metric.split(' (')[0],
      fullMetric: m.metric,
      A: m.normalizedScore !== undefined ? m.normalizedScore : 0,
      value: m.value,
      rawValue: m.rawValue !== undefined ? m.rawValue : (m.value !== undefined ? m.value : "-"),
      standardValue: m.standardValue !== undefined ? m.standardValue : "-",
      fullMark: m.maxValue || 100
    }));
  }

  const getPerformanceChartData = () => {
    if (!performanceData || performanceData.length === 0) return [];
    const chartData = [];
    performanceData.forEach((metricGroup) => {
      metricGroup.data.forEach((point) => {
        const existingPoint = chartData.find((p) => p.date === point.date);
        if (existingPoint) {
          existingPoint[point.metric] = point.normalizedScore;
          existingPoint[`${point.metric}_raw`] = point.value;
          existingPoint[`${point.metric}_change`] = point.percentageChange;
        } else {
          chartData.push({
            date: point.date,
            [point.metric]: point.normalizedScore,
            [`${point.metric}_raw`]: point.value,
            [`${point.metric}_change`]: point.percentageChange,
          });
        }
      });
    });
    return chartData.sort((a, b) => new Date(a.date) - new Date(b.date));
  };

  const performanceChartData = getPerformanceChartData();

  return (
    <div className="max-w-5xl mx-auto font-sans">
      <button
        onClick={() => {
          if (onBack) onBack();
          else navigate("/medis/athletes");
        }}
        className="flex items-center text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:text-blue-300 transition-colors bg-blue-50 dark:bg-blue-900/30 px-3 py-1.5 rounded-lg text-sm font-medium mb-6"
      >
        <ArrowLeft className="w-4 h-4 mr-2" />
        Kembali ke Daftar Atlet
      </button>

      {/* Main Profile Header */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-4 sm:p-6 mb-6">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div className="flex items-center space-x-3.5 sm:space-x-6 min-w-0 w-full lg:w-auto">
            {athlete.photo_url ? (
              <img src={athlete.photo_url} alt={athlete.name} className="w-14 h-14 sm:w-20 sm:h-20 bg-blue-600 rounded-full object-cover border border-gray-200 dark:border-slate-600 shadow-sm shrink-0" />
            ) : (
              <div className="w-14 h-14 sm:w-20 sm:h-20 bg-blue-600 rounded-full flex items-center justify-center text-white text-xl sm:text-3xl font-bold shrink-0">
                {athlete.name.charAt(0)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white truncate">{athlete.name}</h1>
              <div className="text-xs sm:text-sm text-gray-500 dark:text-gray-200 mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span>{athlete.position}</span>
                <span>•</span>
                <span>
                  {athlete.date_of_birth
                    ? `${new Date().getFullYear() - new Date(athlete.date_of_birth).getFullYear()} tahun`
                    : "Usia tidak diketahui"}
                </span>
                <span>•</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                    statusStyles[athlete.status] || "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200"
                  }`}
                >
                  {athlete.status}
                </span>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 w-full lg:w-auto mt-2 lg:mt-0">
            <button 
              onClick={handleExportPDF}
              className="w-full sm:w-auto px-3.5 sm:px-4 py-2.5 sm:py-2 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:bg-slate-600 text-gray-700 dark:text-gray-200 text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center justify-center border border-gray-200 dark:border-slate-600 shadow-sm active:scale-95"
            >
              <Download className="w-4 h-4 mr-2 shrink-0" />
              <span className="whitespace-nowrap">Cetak Rekam Medis</span>
            </button>
            <button 
              onClick={() => setIsAssessmentModalOpen(true)}
              className="w-full sm:w-auto px-3.5 sm:px-4 py-2.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center justify-center shadow-sm active:scale-95"
            >
              <Activity className="w-4 h-4 mr-2 shrink-0" />
              <span className="whitespace-nowrap">Input Assessment</span>
            </button>
            <button 
              onClick={() => navigate("/medis/injuries")}
              className="w-full sm:w-auto px-3.5 sm:px-4 py-2.5 sm:py-2 bg-red-500 hover:bg-red-600 text-white text-xs sm:text-sm font-medium rounded-lg transition-colors flex items-center justify-center shadow-sm active:scale-95"
            >
              <ShieldAlert className="w-4 h-4 mr-2 shrink-0" />
              <span className="whitespace-nowrap">Catat Cedera</span>
            </button>
          </div>
        </div>

        {/* Mini Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mt-6 sm:mt-8 pt-4 sm:pt-6 border-t border-gray-100 dark:border-slate-700">
          <div className="bg-blue-50 dark:bg-blue-900/50 p-3 rounded-xl flex flex-col items-center justify-center text-center">
            <span className="text-xs text-blue-600 dark:text-blue-400 font-semibold uppercase tracking-wider mb-1">Data Fisik Terakhir</span>
            <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
              {getLatestDate('Fisik & BIA') ? new Date(getLatestDate('Fisik & BIA')).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "-"}
            </span>
          </div>
          <div className="bg-green-50 dark:bg-green-900/50 p-3 rounded-xl flex flex-col items-center justify-center text-center">
            <span className="text-xs text-green-600 dark:text-green-400 font-semibold uppercase tracking-wider mb-1">Data Tidur Terakhir</span>
            <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
              {getLatestDate('Mental & Tidur') ? new Date(getLatestDate('Mental & Tidur')).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "-"}
            </span>
          </div>
          <div className="bg-purple-50/50 dark:bg-purple-900/30 p-3 rounded-xl flex flex-col items-center justify-center text-center">
            <span className="text-xs text-purple-600 dark:text-purple-400 font-semibold uppercase tracking-wider mb-1">Data Mental Terakhir</span>
            <span className="text-xs sm:text-sm font-bold text-gray-900 dark:text-white">
              {getLatestDate('ERP') ? new Date(getLatestDate('ERP')).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "-"}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-gray-200 dark:border-slate-600 mb-6 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab("profil")}
          className={`pb-4 px-6 text-sm font-medium flex items-center transition-colors border-b-2 dark:border-slate-700 ${
            activeTab === "profil"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-gray-500 dark:text-gray-200 hover:text-gray-700 dark:text-gray-200"
          }`}
        >
          <User className="w-4 h-4 mr-2" />
          Profil
        </button>
        <button
          onClick={() => setActiveTab("riwayat")}
          className={`pb-4 px-6 text-sm font-medium flex items-center transition-colors border-b-2 dark:border-slate-700 ${
            activeTab === "riwayat"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-gray-500 dark:text-gray-200 hover:text-gray-700 dark:text-gray-200"
          }`}
        >
          <FileText className="w-4 h-4 mr-2" />
          Riwayat
        </button>
        <button
          onClick={() => setActiveTab("visual")}
          className={`pb-4 px-6 text-sm font-medium flex items-center transition-colors border-b-2 dark:border-slate-700 ${
            activeTab === "visual"
              ? "border-blue-600 text-blue-600 dark:text-blue-400"
              : "border-transparent text-gray-500 dark:text-gray-200 hover:text-gray-700 dark:text-gray-200"
          }`}
        >
          <Activity className="w-4 h-4 mr-2" />
          Visualisasi Performa
        </button>
      </div>

      {/* Tab Content */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6">
        
        {activeTab === "profil" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-12">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4">Profil Atlet</h3>
              <div className="space-y-3">
                <div className="flex justify-between border-b border-gray-50 pb-2">
                  <span className="text-sm text-gray-500 dark:text-gray-200">Nama Lengkap</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{athlete.name}</span>
                </div>
                <div className="flex justify-between border-b border-gray-50 pb-2">
                  <span className="text-sm text-gray-500 dark:text-gray-200">Posisi</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">{athlete.position}</span>
                </div>
                <div className="flex justify-between border-b border-gray-50 pb-2">
                  <span className="text-sm text-gray-500 dark:text-gray-200">Tanggal Lahir</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {athlete.date_of_birth ? new Date(athlete.date_of_birth).toLocaleDateString('id-ID') : "-"}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4">Status Terkini</h3>
              <div className="space-y-3">
                <div className="flex justify-between border-b border-gray-50 pb-2">
                  <span className="text-sm text-gray-500 dark:text-gray-200">Status Kesiapan</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${statusStyles[athlete.status] || "bg-gray-100 dark:bg-slate-700"}`}>
                    {athlete.status}
                  </span>
                </div>
                <div className="flex justify-between border-b border-gray-50 pb-2">
                  <span className="text-sm text-gray-500 dark:text-gray-200">Terakhir Diasses</span>
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {athlete.last_assessment_date ? new Date(athlete.last_assessment_date).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Recommendations Embedded in Profil */}
            {recommendations && (
              <div className="col-span-1 md:col-span-2 mt-6 pt-6 border-t border-gray-100 dark:border-slate-700">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 flex items-center">
                      <ShieldAlert className="w-5 h-5 text-red-500 dark:text-red-400 mr-2" />
                      Peringatan & Saran Medis
                    </h3>
                    {recommendations.ruleBased && recommendations.ruleBased.length > 0 ? (
                      <ul className="space-y-3">
                        {recommendations.ruleBased.map((rec, i) => (
                          <li key={i} className="p-4 bg-red-50 dark:bg-red-900/30 border border-red-100 rounded-xl text-sm text-red-800 dark:text-red-300 flex items-start">
                            <span className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold px-2 py-0.5 rounded mr-3 mt-0.5 text-xs">Prioritas {rec.priority}</span>
                            <span>{rec.recommendation}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="p-4 bg-green-50 dark:bg-green-900/30 border border-green-100 rounded-xl text-sm text-green-800 dark:text-green-300">
                        Kondisi stabil. Tidak ada peringatan medis khusus saat ini.
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4 mt-8 flex items-center">
                      <Activity className="w-5 h-5 text-blue-500 mr-2" />
                      Rekomendasi Program Latihan
                    </h3>

                    {/* Assigned Practices */}
                    {assignedPrograms && assignedPrograms.length > 0 && (
                      <div className="p-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl shadow-sm mt-6">
                        <div className="flex items-center mb-6 space-x-2">
                          <Activity className="w-5 h-5 text-green-600 dark:text-green-400" />
                          <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                            Tugas Latihan Individu Aktif
                          </h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {assignedPrograms.map(program => (
                            <div key={program.id} className="p-4 border border-green-100 rounded-xl bg-green-50 dark:bg-green-900/30 hover:border-green-300 transition-colors">
                              <div className="flex justify-between items-start mb-2">
                                <h4 className="font-bold text-gray-900 dark:text-white">{program.exercise_name}</h4>
                                <span className="px-2 py-1 text-[10px] font-bold text-green-800 dark:text-green-300 bg-green-100 dark:bg-green-900/30 rounded uppercase tracking-wider">
                                  {program.exercise_type}
                                </span>
                              </div>
                              <p className="text-sm text-gray-700 dark:text-gray-200 font-medium">
                                {program.sets} Sets x {program.reps} Reps
                              </p>
                              <p className="text-xs text-gray-500 dark:text-gray-200 mt-1.5 flex flex-wrap gap-2">
                                <span>Freq: <strong className="text-gray-700 dark:text-gray-200">{program.frequency}</strong></span>
                                <span>•</span>
                                <span>Intensitas: <strong className="text-gray-700 dark:text-gray-200">{program.intensity}</strong></span>
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Training Suggestions */}
                    {recommendations.trainingSuggestions && recommendations.trainingSuggestions.length > 0 ? (
                      <div className="mt-8 pt-6 border-t border-gray-100 dark:border-slate-700">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
                          <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                            <span>Rekomendasi Latihan (Target Kelemahan)</span>
                          </h3>
                          {recommendations.weakestStat && (
                            <div className="inline-flex items-center px-3 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 rounded-full text-xs font-bold border border-amber-200 dark:border-amber-700 shadow-sm">
                              <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mr-1.5 inline" />
                              Statistik Terlemah: {recommendations.weakestStat}
                            </div>
                          )}
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
                          Rekomendasi program latihan berikut dihasilkan secara otomatis dari analisis kelemahan statistik atlet.
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {recommendations.trainingSuggestions.map((rec, i) => (
                            <div key={i} className="p-4 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-slate-700/50 dark:to-slate-800 border border-indigo-100 dark:border-slate-600 rounded-xl hover:shadow-lg transition-all duration-300 relative overflow-hidden">
                              {i === 0 && recommendations.weakestStat && (
                                <span className="absolute top-3 right-3 px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-extrabold rounded uppercase tracking-wider shadow-sm">
                                  Prioritas
                                </span>
                              )}
                              <div className="flex justify-between items-start mb-1 pr-16">
                                <h4 className="font-bold text-gray-900 dark:text-white text-base">{rec.name}</h4>
                              </div>
                              <p className="text-xs text-gray-600 dark:text-gray-300 mb-2 leading-relaxed">{rec.description}</p>
                              {rec.reason && (
                                <div className="mb-3 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-900/40 px-2.5 py-1.5 rounded-lg border border-indigo-200/50 dark:border-indigo-800/50 flex items-center">
                                  <Target className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 mr-1.5 shrink-0 inline" />
                                  <span>{rec.reason}</span>
                                </div>
                              )}
                              <div className="flex flex-wrap gap-2 items-center">
                                <span className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40 px-2.5 py-0.5 rounded-md">
                                  {rec.type}
                                </span>
                                <span className="text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 px-2.5 py-0.5 rounded-md">
                                  Fokus: {rec.focus_area}
                                </span>
                                {rec.intensity && (
                                  <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-bold rounded-md shadow-sm ${
                                    rec.intensity.includes("Tinggi")
                                      ? "bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800"
                                      : rec.intensity.includes("Sedang")
                                      ? "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800"
                                      : "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800"
                                  }`}>
                                    <Flame className="w-3.5 h-3.5 mr-1 inline shrink-0" />
                                    <span>{rec.intensity}</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-500 dark:text-gray-200 mt-6">Tidak ada rekomendasi spesifik saat ini.</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "riwayat" && (
          <div>
            <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-4">Riwayat Assessment</h3>
            {assessments.length === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-200 text-center py-8">Belum ada riwayat assessment.</p>
            ) : (
              <div className="space-y-4">
                {assessments.map(a => (
                  <div key={a.id} className="border border-gray-100 dark:border-slate-700 rounded-lg overflow-hidden transition-colors">
                    <div 
                      className="p-4 hover:bg-gray-50 dark:bg-slate-900 cursor-pointer flex justify-between items-center bg-white dark:bg-slate-800"
                      onClick={() => toggleAssessment(a.id)}
                    >
                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-semibold text-gray-900 dark:text-white text-sm">Assessment {new Date(a.date).toLocaleDateString('id-ID')}</span>
                          <span className="text-xs text-gray-500 dark:text-gray-200">Oleh: {a.assessor_name || "Sistem"}</span>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-200 line-clamp-2">
                          {a.notes || "Tidak ada catatan."}
                        </p>
                      </div>
                      <div className="ml-4 text-gray-400">
                        {expandedAssessments[a.id] ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </div>
                    </div>
                    
                    {/* Expanded Detail View */}
                    {expandedAssessments[a.id] && a.metrics && a.metrics.length > 0 && (
                      <div className="bg-gray-50 dark:bg-slate-900 p-4 border-t border-gray-100 dark:border-slate-700">
                        {['Fisik & BIA', 'Mental & Tidur', 'ERP'].map(cat => {
                          const catMetrics = a.metrics.filter(m => m.metric_category === cat);
                          if (catMetrics.length === 0) return null;
                          return (
                            <div key={cat} className="mb-4 last:mb-0">
                              <h4 className="text-xs font-bold text-gray-900 dark:text-white mb-2 uppercase tracking-wide border-b border-gray-200 dark:border-slate-600 pb-1">{cat}</h4>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 mt-2">
                                {catMetrics.map((m, idx) => (
                                  <div key={idx} className="flex justify-between pb-1">
                                    <span className="text-xs text-gray-600 dark:text-gray-200">{m.metric_name}</span>
                                    <span className="text-xs font-semibold text-gray-900 dark:text-white">{m.value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "visual" && (
          <div className="space-y-12">
            <div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6 text-center">Spider Chart - Data Fisik Terbaru</h3>
              <div className="h-[400px] w-full flex justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="80%" data={radarData}>
                    <PolarGrid stroke="#e5e7eb" />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: '#4b5563', fontSize: 12 }} />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                    <Tooltip 
                      formatter={(value, name, props) => {
                        const payload = props?.payload || {};
                        const score = payload.A !== undefined ? payload.A : (value !== undefined ? value : 0);
                        const raw = payload.rawValue !== undefined && payload.rawValue !== null ? payload.rawValue : (payload.value !== undefined ? payload.value : "-");
                        const std = payload.standardValue !== undefined && payload.standardValue !== null ? payload.standardValue : "-";
                        return [
                          `Skor: ${score} (Nilai: ${raw} | Standar: ${std})`,
                          "Detail"
                        ];
                      }}
                      contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Radar
                      name="Performa"
                      dataKey="A"
                      stroke="#2563eb"
                      fill="#3b82f6"
                      fillOpacity={0.5}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="pt-8 border-t border-gray-100 dark:border-slate-700">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-sm font-bold text-gray-900 dark:text-white">Athlete Growth Tracker</h3>
                <div className="flex space-x-2">
                  {["Fisik & BIA", "Mental & Tidur", "ERP"].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                        selectedCategory === cat
                          ? "bg-blue-600 text-white"
                          : "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:bg-slate-600"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {loadingPerformance ? (
                <div className="h-[300px] w-full flex items-center justify-center text-gray-500 dark:text-gray-200">
                  Loading data...
                </div>
              ) : performanceChartData.length > 0 ? (
                <div className="h-[300px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={performanceChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="date"
                        tick={{ fontSize: 12 }}
                        tickFormatter={(date) =>
                          new Date(date).toLocaleDateString("id-ID", {
                            month: "short",
                            day: "numeric",
                          })
                        }
                      />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} />
                      <Tooltip
                        labelFormatter={(date) => new Date(date).toLocaleDateString('id-ID')}
                        formatter={(value, name) => {
                          if (name.includes("_change") || name.includes("_raw")) return null;
                          const changeName = `${name}_change`;
                          const rawName = `${name}_raw`;
                          const dataPoint = performanceChartData.find(d => d[name] === value);
                          const change = dataPoint?.[changeName];
                          const rawVal = dataPoint?.[rawName] || value;
                          return [
                            `${rawVal} ${change ? `(${change > 0 ? "+" : ""}${change}%)` : ""}`,
                            name,
                          ];
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      {performanceData.map((metricGroup, idx) => (
                        <Line
                          key={idx}
                          type="monotone"
                          dataKey={metricGroup.metric}
                          stroke={`hsl(${idx * 45}, 70%, 50%)`}
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500 dark:text-gray-200 text-sm">
                  Belum ada data history yang cukup untuk menampilkan grafik.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <AssessmentForm 
        isOpen={isAssessmentModalOpen} 
        onClose={() => {
          setIsAssessmentModalOpen(false);
          queryClient.invalidateQueries({ queryKey: ['assessments', athleteId] });
          queryClient.invalidateQueries({ queryKey: ['athlete', athleteId] });
        }} 
        athleteId={athleteId} 
        athleteName={athlete.name} 
      />
    </div>
  );
}
