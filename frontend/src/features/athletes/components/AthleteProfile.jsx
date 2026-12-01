import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { athleteAPI, assessmentAPI, dashboardAPI, exerciseAPI } from "../../../services/api";
import axios from "axios";
import RTPTrackerModal from "../../injuries/components/RTPTrackerModal";
import AssessmentHistoryList from "../../assessments/components/AssessmentHistoryList";
import { useAuth } from "../../../context/AuthContexts";
import { useToast } from "../../../hooks/useToast";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Activity,
  Brain,
  Moon,
  Dumbbell,
  Clock,
  AlertCircle,
  ActivitySquare,
  Target,
  Zap,
  Flame,
  Plus,
  Trash2,
  X,
  FileText
} from "lucide-react";
import {
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { AlertTriangle, Lightbulb } from "lucide-react";
import { useTheme } from "../../../context/ThemeContext";

const METRIC_CATEGORIES = [
  { value: "Fisik & BIA", label: "Fisik & BIA" },
  { value: "Mental & Tidur", label: "Mental & Tidur" },
  { value: "ERP", label: "ERP (Kesiapan & Beban)" },
];

export default function AthleteProfile() {
  const { theme } = useTheme();
  const { user } = useAuth();
  const { addToast } = useToast();
  const isMedis = user?.role === 'medis';
  const { id } = useParams();
  const athleteId = id ? id.split('-')[0] : null;
  const navigate = useNavigate();
  const [athlete, setAthlete] = useState(null);
  const [performanceData, setPerformanceData] = useState([]);
  const [physicalData, setPhysicalData] = useState(null);
  const [mentalData, setMentalData] = useState(null);
  const [sleepData, setSleepData] = useState(null);
  const [erpData, setErpData] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState("Fisik & BIA");
  const [selectedMetric, setSelectedMetric] = useState(null);
  const [recommendations, setRecommendations] = useState({
    ruleBased: [],
    trainingSuggestions: [],
  });
  const [assignedPrograms, setAssignedPrograms] = useState([]);
  const [rtpProtocols, setRtpProtocols] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [selectedRTP, setSelectedRTP] = useState(null);
  const [loading, setLoading] = useState(true);

  // Practice Assignment Modal state (for medical staff)
  const [isAssignPracticeOpen, setIsAssignPracticeOpen] = useState(false);
  const [exerciseLibrary, setExerciseLibrary] = useState([]);
  const [isSubmittingPractice, setIsSubmittingPractice] = useState(false);
  const [newPractice, setNewPractice] = useState({
    exerciseId: "",
    frequency: "3x Seminggu",
    intensity: "Sedang",
    sets: 3,
    reps: 10
  });

  const openAssignModal = async () => {
    setIsAssignPracticeOpen(true);
    try {
      const res = await exerciseAPI.getAll();
      const list = res.data || [];
      setExerciseLibrary(list);
      if (list.length > 0 && !newPractice.exerciseId) {
        setNewPractice(prev => ({ ...prev, exerciseId: list[0].id }));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssignPractice = async (e) => {
    e.preventDefault();
    if (!newPractice.exerciseId) {
      addToast("Pilih latihan terlebih dahulu", "warning");
      return;
    }
    setIsSubmittingPractice(true);
    try {
      await exerciseAPI.createProgram({
        athleteId: parseInt(athleteId),
        ...newPractice
      });
      addToast("Latihan berhasil ditugaskan ke atlet!", "success");
      setIsAssignPracticeOpen(false);
      fetchAthleteData();
    } catch (err) {
      addToast("Gagal menugaskan latihan", "error");
    } finally {
      setIsSubmittingPractice(false);
    }
  };

  const handleRemovePractice = async (programId, programName) => {
    if (!window.confirm(`Hapus latihan "${programName}" dari atlet ini?`)) return;
    try {
      await exerciseAPI.deleteProgram(programId);
      addToast("Latihan berhasil dihapus dari atlet", "success");
      fetchAthleteData();
    } catch (err) {
      addToast("Gagal menghapus latihan", "error");
    }
  };

  useEffect(() => {
    if (athleteId) {
      fetchAthleteData();
    }
  }, [athleteId]);

  useEffect(() => {
    if (athleteId && selectedCategory) {
      fetchPerformanceData();
    }
  }, [athleteId, selectedCategory, selectedMetric]);

  const fetchAthleteData = async () => {
    try {
      const token = localStorage.getItem("token");
      const [athleteRes, physicalRes, mentalRes, sleepRes, erpRes, recommendationRes, programsRes, rtpRes, assessmentsRes] =
        await Promise.all([
          athleteAPI.getById(athleteId),
          dashboardAPI.getPhysical(athleteId),
          dashboardAPI.getMental(athleteId),
          dashboardAPI.getSleep(athleteId),
          dashboardAPI.getERP(athleteId),
          dashboardAPI.getRecommendations(athleteId),
          exerciseAPI.getTrainingPrograms(),
          axios.get(`/api/rtp/athlete/${athleteId}`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ data: [] })),
          assessmentAPI.getByAthlete(athleteId).catch(() => ({ data: [] }))
        ]);

      setAthlete(athleteRes.data);
      setPhysicalData(physicalRes.data);
      setMentalData(mentalRes.data);
      setSleepData(sleepRes.data);
      setErpData(erpRes.data);
      setRecommendations(recommendationRes.data);
      const athletePrograms = programsRes.data.filter(p => p.athlete_id === parseInt(athleteId));
      setAssignedPrograms(athletePrograms);
      setRtpProtocols(rtpRes.data || []);
      setAssessments(Array.isArray(assessmentsRes.data) ? assessmentsRes.data : []);
    } catch (err) {
      console.error("Failed to fetch athlete data:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchPerformanceData = async () => {
    try {
      const response = await dashboardAPI.getPerformance(
        athleteId,
        selectedCategory,
        selectedMetric
      );
      setPerformanceData(response.data);
    } catch (err) {
      console.error("Failed to fetch performance data:", err);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-6 bg-white dark:bg-slate-800 rounded-lg animate-pulse">
            <div className="w-1/3 h-6 mb-4 bg-gray-200 dark:bg-slate-600 rounded"></div>
            <div className="h-64 bg-gray-200 dark:bg-slate-600 rounded"></div>
          </div>
        ))}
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

  // Prepare chart data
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

  const radarData =
    physicalData?.metrics.map((m) => ({
      metric: m.metric.split(' (')[0],
      fullMetric: m.metric,
      value: m.normalizedScore !== undefined ? m.normalizedScore : 0,
      rawValue: m.rawValue !== undefined ? m.rawValue : (m.value !== undefined ? m.value : "-"),
      standardValue: m.standardValue !== undefined ? m.standardValue : "-",
      fullMark: m.maxValue || 100,
    })) || [];

  const mentalBarData =
    mentalData?.metrics.map((m) => ({
      name: m.metric,
      value: m.value,
      maxValue: m.maxValue,
    })) || [];

  const sleepBarData =
    sleepData?.metrics.map((m) => ({
      name: m.metric,
      value: m.value,
      maxValue: m.maxValue,
    })) || [];

  const erpBarData =
    erpData?.metrics.map((m) => ({
      name: m.metric,
      value: m.value,
      maxValue: m.maxValue,
    })) || [];

  const performanceChartData = getPerformanceChartData();

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center mb-4 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Kembali
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-gray-100 dark:border-slate-700 shadow-sm">
          <div className="flex items-center gap-4">
            {athlete.photo_url ? (
              <img src={athlete.photo_url} alt={athlete.name} className="w-16 h-16 rounded-full object-cover border border-gray-200 dark:border-slate-600 shadow-sm" />
            ) : (
              <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-600 text-white rounded-2xl flex items-center justify-center font-black text-2xl shadow-md shadow-indigo-500/20 shrink-0">
                {athlete.name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">{athlete.name}</h2>
              <div className="flex items-center mt-2 space-x-3">
                <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{athlete.position}</span>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold ${
                  athlete.status === "Prima"
                    ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800"
                    : athlete.status === "Fit"
                    ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    : athlete.status === "Pemulihan"
                    ? "bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-800"
                    : "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
                }`}
              >
                {athlete.status}
              </span>
            </div>
          </div>

          {athlete.last_assessment_date && (
            <div className="sm:text-right pt-3 sm:pt-0 border-t sm:border-t-0 border-gray-100 dark:border-slate-700">
              <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Asesmen Terakhir</p>
              <p className="font-bold text-gray-900 dark:text-white mt-0.5">
                {new Date(athlete.last_assessment_date).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* RTP Rehabilitation Banner */}
      {rtpProtocols.length > 0 && (
        <div className="mb-6 p-6 bg-gradient-to-r from-teal-600 to-emerald-600 rounded-3xl text-white shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative overflow-hidden">
          <div className="absolute -right-10 -bottom-10 w-48 h-48 bg-white/10 rounded-full blur-2xl"></div>
          <div className="flex items-center gap-4 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-white shrink-0 shadow-inner">
              <Activity className="w-7 h-7 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-teal-100">Protokol Rehabilitasi Medis (RTP 5 Tahap)</span>
                <span className="px-2 py-0.5 rounded-full bg-white text-teal-800 text-[10px] font-black uppercase">
                  {rtpProtocols[0].status === 'Completed' ? 'Siap Bertanding' : `Tahap ${rtpProtocols[0].current_stage} dari 5`}
                </span>
              </div>
              <h3 className="text-lg font-black mt-0.5">Cedera: {rtpProtocols[0].injury_type} ({rtpProtocols[0].severity_level})</h3>
              <p className="text-xs text-teal-100 mt-1">Pantau kemajuan pemulihan klinis dan berikan persetujuan medis (Sign-off).</p>
            </div>
          </div>
          <button
            onClick={() => setSelectedRTP(rtpProtocols[0])}
            className="px-5 py-2.5 bg-white text-teal-800 hover:bg-teal-50 font-black text-xs rounded-xl shadow-md transition-all active:scale-95 shrink-0 relative z-10 flex items-center gap-2"
          >
            <span>Kelola Protokol RTP</span>
          </button>
        </div>
      )}

      {/* Performance Tracking Chart */}
      <div className="p-6 sm:p-8 mb-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                Grafik Pertumbuhan & Perkembangan Atlet
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Tren perubahan skor metrik dari waktu ke waktu</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 p-1.5 bg-gray-100/80 dark:bg-slate-900 rounded-2xl border border-gray-200/60 dark:border-slate-700">
            {METRIC_CATEGORIES.map((cat) => (
              <button
                key={cat.value}
                onClick={() => {
                  setSelectedCategory(cat.value);
                  setSelectedMetric(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                  selectedCategory === cat.value
                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30 scale-[1.02]"
                    : "text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-slate-800"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        {performanceChartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={performanceChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f0f0f0'} />
              <XAxis
                dataKey="date"
                tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }}
                tickFormatter={(date) =>
                  new Date(date).toLocaleDateString("id-ID", {
                    month: "short",
                    day: "numeric",
                  })
                }
              />
              <YAxis domain={[0, 100]} tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
              <Tooltip
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                labelFormatter={(date) => new Date(date).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                formatter={(value, name) => {
                  if (name.includes("_change") || name.includes("_raw")) return null;
                  const changeName = `${name}_change`;
                  const rawName = `${name}_raw`;
                  
                  const dataPoint = performanceChartData.find(d => d[name] === value);
                  const change = dataPoint?.[changeName];
                  const rawVal = dataPoint?.[rawName] || value;
                  
                  return [
                    `${rawVal} ${
                      change ? `(${change > 0 ? "+" : ""}${change}%)` : ""
                    }`,
                    name,
                  ];
                }}
              />
              <Legend wrapperStyle={{ paddingTop: '16px' }} />
              {performanceData.map((metricGroup, idx) => (
                <Line
                  key={idx}
                  type="monotone"
                  dataKey={metricGroup.metric}
                  stroke={`hsl(${idx * 70 + 220}, 80%, 55%)`}
                  strokeWidth={3}
                  dot={{ r: 5, strokeWidth: 2, fill: theme === 'dark' ? '#1e293b' : '#ffffff' }}
                  activeDot={{ r: 7 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="py-16 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700 flex flex-col items-center justify-center">
            <TrendingUp className="w-10 h-10 text-gray-300 dark:text-slate-600 mb-3 animate-pulse" />
            <p className="text-sm font-bold text-gray-600 dark:text-gray-300">Belum Ada Data Pemantauan</p>
            <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Catatan performa untuk kategori ini akan muncul otomatis saat asesmen baru ditambahkan.</p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 mb-6 lg:grid-cols-2">
        {/* Physical Assessment - Spider Chart */}
        <div className="p-6 sm:p-8 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-green-50 dark:bg-green-900/30 rounded-2xl text-green-600 dark:text-green-400">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Asesmen Fisik (Spider Chart)
              </h3>
            </div>
            {physicalData?.overallScore !== undefined && (
              <div className="text-right">
                <p className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider">Skor Kebugaran</p>
                <p className="text-2xl font-black text-green-600 dark:text-green-400">
                  {physicalData.overallScore}%
                </p>
              </div>
            )}
          </div>

          {radarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke={theme === 'dark' ? '#334155' : '#e5e7eb'} />
                <PolarAngleAxis dataKey="metric" tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                <Radar
                  name="Skor"
                  dataKey="value"
                  stroke="#10b981"
                  strokeWidth={2}
                  fill="#10b981"
                  fillOpacity={0.5}
                />
                <Tooltip 
                  formatter={(value, name, props) => {
                    const payload = props?.payload || {};
                    const score = payload.value !== undefined ? payload.value : (value !== undefined ? value : 0);
                    const raw = payload.rawValue !== undefined && payload.rawValue !== null ? payload.rawValue : "-";
                    const std = payload.standardValue !== undefined && payload.standardValue !== null ? payload.standardValue : "-";
                    return [
                      `Skor: ${score} (Nilai: ${raw} | Standar: ${std})`,
                      "Detail"
                    ];
                  }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                />
              </RadarChart>
            </ResponsiveContainer>
          ) : (
            <div className="py-16 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
              <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Belum Ada Data Asesmen Fisik</p>
            </div>
          )}
        </div>

        {/* Mental Health - Bar Chart */}
        <div className="p-6 sm:p-8 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center mb-6 space-x-3">
            <div className="p-2.5 bg-purple-50 dark:bg-purple-900/30 rounded-2xl text-purple-600 dark:text-purple-400">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Kondisi Mental & Psikologis
            </h3>
          </div>

          {mentalBarData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={mentalBarData} layout="vertical" margin={{ left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f0f0f0'} />
                <XAxis type="number" domain={[0, 10]} tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
                <YAxis dataKey="name" type="category" width={140} tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 11 }} />
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                  cursor={{ fill: theme === 'dark' ? '#334155' : '#f9fafb' }}
                />
                <Bar dataKey="value" fill="#a855f7" radius={[0, 8, 8, 0]} name="Skor" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="py-16 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
              <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Belum Ada Data Mental</p>
            </div>
          )}
        </div>
      </div>

      {/* Sleep Quality */}
      <div className="p-6 sm:p-8 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center mb-6 space-x-3">
          <div className="p-2.5 bg-blue-50 dark:bg-blue-900/30 rounded-2xl text-blue-600 dark:text-blue-400">
            <Moon className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-white">Kualitas & Durasi Tidur</h3>
        </div>

        {sleepData?.warning && (
          <div className="flex items-center px-4 py-3 mb-6 text-yellow-800 dark:text-yellow-300 border border-yellow-200 rounded-2xl bg-yellow-50 dark:bg-yellow-900/30">
            <AlertCircle className="flex-shrink-0 w-5 h-5 mr-2" />
            <span className="text-sm font-medium">{sleepData.warning}</span>
          </div>
        )}

        {sleepBarData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={sleepBarData}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f0f0f0'} />
              <XAxis dataKey="name" tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
              <YAxis tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                cursor={{ fill: theme === 'dark' ? '#334155' : '#f9fafb' }}
              />
              <Legend wrapperStyle={{ paddingTop: '12px' }} />
              <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} name="Skor" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="py-16 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Belum Ada Data Tidur</p>
          </div>
        )}
      </div>

      {/* ERP Statistics */}
      <div className="p-6 sm:p-8 mt-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center mb-6 space-x-3">
          <div className="p-2.5 bg-orange-50 dark:bg-orange-900/30 rounded-2xl text-orange-600 dark:text-orange-400">
            <ActivitySquare className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">Statistik ERP (Kesiapan & Beban Latihan)</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">Tingkat Exertion (RPE) dan Nyeri Otot setelah latihan</p>
          </div>
        </div>

        {erpBarData.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={erpBarData} layout="vertical" margin={{ left: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f0f0f0'} />
              <XAxis type="number" domain={[0, 10]} tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
              <YAxis dataKey="name" type="category" width={180} tick={{ fill: theme === 'dark' ? '#94a3b8' : '#6b7280', fontSize: 12 }} />
              <Tooltip 
                contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', backgroundColor: theme === 'dark' ? '#1e293b' : '#ffffff', color: theme === 'dark' ? '#f8fafc' : '#0f172a' }}
                cursor={{ fill: theme === 'dark' ? '#334155' : '#f9fafb' }}
              />
              <Bar dataKey="value" fill="#ea580c" radius={[0, 8, 8, 0]} name="Skor" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="py-16 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Belum Ada Data ERP</p>
          </div>
        )}
      </div>

      {/* Rule-Based Recommendations */}
      {recommendations.ruleBased && recommendations.ruleBased.length > 0 && (
        <div className="p-6 sm:p-8 mt-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center mb-6 space-x-3">
            <div className="p-2.5 bg-yellow-50 dark:bg-yellow-900/30 rounded-2xl text-yellow-600 dark:text-yellow-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
              Rekomendasi Medis & Pemantauan
            </h3>
          </div>
          <div className="space-y-3">
            {recommendations.ruleBased.map((rec, idx) => (
              <div
                key={idx}
                className="p-4 border border-yellow-200/80 dark:border-yellow-800/80 rounded-2xl bg-yellow-50/70 dark:bg-yellow-900/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{rec.recommendation}</p>
                {rec.priority && (
                  <span className="inline-flex items-center px-2.5 py-1 text-xs font-extrabold text-yellow-800 dark:text-yellow-300 bg-yellow-100 dark:bg-yellow-900/40 rounded-xl shrink-0">
                    Prioritas: {rec.priority}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assigned Practices */}
      {(assignedPrograms?.length > 0 || isMedis) && (
        <div className="p-6 sm:p-8 mt-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-6 gap-3">
            <div className="flex items-center space-x-3">
              <div className="p-2.5 bg-green-50 dark:bg-green-900/30 rounded-2xl text-green-600 dark:text-green-400">
                <ActivitySquare className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Program Latihan Mandiri yang Ditugaskan
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">Latihan pemulihan dan peningkatan performa individu</p>
              </div>
            </div>

            {isMedis && (
              <button
                onClick={openAssignModal}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs shadow-sm transition-all shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                Tugaskan Latihan
              </button>
            )}
          </div>

          {assignedPrograms.length > 0 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {assignedPrograms.map((program) => (
                <div
                  key={program.id}
                  className="p-5 border border-green-200/80 dark:border-green-800/80 rounded-2xl bg-green-50/70 dark:bg-green-900/20 flex flex-col justify-between shadow-sm relative group"
                >
                  <div>
                    <div className="flex justify-between items-start mb-2 gap-2">
                      <h4 className="font-bold text-gray-900 dark:text-white text-base pr-2">{program.exercise_name}</h4>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-0.5 text-[10px] font-black text-green-800 dark:text-green-300 bg-green-200/80 dark:bg-green-800/50 rounded-lg uppercase tracking-wider">
                          {program.exercise_type}
                        </span>
                        {isMedis && (
                          <button
                            onClick={() => handleRemovePractice(program.id, program.exercise_name)}
                            className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                            title="Hapus latihan ini dari atlet"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                      {program.sets} Set × {program.reps} Repetisi
                    </p>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-3 pt-3 border-t border-green-200/50 dark:border-green-800/50">
                    Frekuensi: <strong className="text-gray-700 dark:text-gray-200">{program.frequency}</strong> • Intensitas: <strong className="text-gray-700 dark:text-gray-200">{program.intensity}</strong>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
              <p className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2">Belum ada program latihan yang ditugaskan untuk atlet ini.</p>
              {isMedis && (
                <button
                  onClick={openAssignModal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl font-bold text-xs transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tugaskan Latihan Sekarang
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Training Suggestions */}
      {recommendations.trainingSuggestions &&
        recommendations.trainingSuggestions.length > 0 && (
          <div className="p-6 mt-6 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-2xl shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-3 gap-2">
              <div className="flex items-center space-x-2">
                <Dumbbell className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  Rekomendasi Latihan (Target Kelemahan)
                </h3>
              </div>
              {recommendations.weakestStat && (
                <div className="inline-flex items-center px-3 py-1 bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 rounded-full text-xs font-bold border border-amber-200 dark:border-amber-700 shadow-sm">
                  <Zap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 mr-1.5 inline" />
                  Statistik Terlemah: {recommendations.weakestStat}
                </div>
              )}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-4">
              Program latihan berikut dirancang berdasarkan hasil evaluasi fisik terakhir untuk meningkatkan dan menutupi kelemahan statistik atlet.
            </p>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {recommendations.trainingSuggestions.map((exercise, idx) => (
                <div
                  key={exercise.exercise_id || idx}
                  className="p-4 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-slate-700/50 dark:to-slate-800 border border-indigo-100 dark:border-slate-600 rounded-xl hover:shadow-lg transition-all duration-300 relative overflow-hidden"
                >
                  {idx === 0 && recommendations.weakestStat && (
                    <span className="absolute top-3 right-3 px-2 py-0.5 bg-indigo-600 text-white text-[10px] font-extrabold rounded uppercase tracking-wider shadow-sm">
                      Prioritas Utama
                    </span>
                  )}
                  <h4 className="font-bold text-gray-900 dark:text-white text-base pr-24">{exercise.name}</h4>
                  <p className="mt-1 text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                    {exercise.description || "-"}
                  </p>
                  {exercise.reason && (
                    <div className="mt-2.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-100/70 dark:bg-indigo-900/40 px-2.5 py-1.5 rounded-lg border border-indigo-200/50 dark:border-indigo-800/50 flex items-center">
                      <Target className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 mr-1.5 shrink-0 inline" />
                      <span>{exercise.reason}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 mt-3 items-center">
                    <span className="px-2.5 py-0.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-900/40 rounded-md">
                      {exercise.type}
                    </span>
                    <span className="px-2.5 py-0.5 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 rounded-md">
                      Fokus: {exercise.focus_area}
                    </span>
                    {exercise.intensity && (
                      <span className={`inline-flex items-center px-2.5 py-0.5 text-xs font-bold rounded-md shadow-sm ${
                        exercise.intensity.includes("Tinggi")
                          ? "bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800"
                          : exercise.intensity.includes("Sedang")
                          ? "bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-300 dark:border-amber-800"
                          : "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300 dark:border-emerald-800"
                      }`}>
                        <Flame className="w-3.5 h-3.5 mr-1 inline shrink-0" />
                        <span>{exercise.intensity}</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Riwayat Asesmen */}
      <div className="p-6 sm:p-8 mt-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-3xl shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-blue-50 dark:bg-blue-900/30 rounded-2xl text-blue-600 dark:text-blue-400">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Riwayat Asesmen</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Daftar seluruh sesi pemeriksaan fisik, mental, tidur, dan ERP atlet</p>
            </div>
          </div>
          <span className="px-3 py-1 text-xs font-bold bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full">
            {assessments.length} sesi
          </span>
        </div>

        <AssessmentHistoryList
          assessments={assessments}
          emptyMessage="Belum ada riwayat asesmen untuk atlet ini."
        />
      </div>
      </div>

      {/* RTP Tracker Modal */}
      {selectedRTP && (
        <RTPTrackerModal
          injuryId={selectedRTP.injury_id}
          athleteName={athlete.name}
          onClose={() => setSelectedRTP(null)}
          onUpdate={() => {
            fetchAthleteData();
            setSelectedRTP(null);
          }}
        />
      )}

      {/* Assign Practice Modal (for medical staff) */}
      {isAssignPracticeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-gray-100 dark:border-slate-700 w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-slate-700 bg-gray-50 dark:bg-slate-900/50">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-green-500/10 text-green-600 rounded-xl">
                  <ActivitySquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-base">Tugaskan Latihan Mandiri</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">Untuk {athlete?.name}</p>
                </div>
              </div>
              <button 
                onClick={() => setIsAssignPracticeOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignPractice} className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Pilih Latihan</label>
                <select
                  value={newPractice.exerciseId}
                  onChange={(e) => setNewPractice({ ...newPractice, exerciseId: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-green-500"
                  required
                >
                  {exerciseLibrary.length === 0 ? (
                    <option value="">Memuat perpustakaan latihan...</option>
                  ) : (
                    exerciseLibrary.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.type} - Fokus: {ex.focus_area})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Jumlah Set</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={newPractice.sets}
                    onChange={(e) => setNewPractice({ ...newPractice, sets: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-bold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Repetisi per Set</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={newPractice.reps}
                    onChange={(e) => setNewPractice({ ...newPractice, reps: parseInt(e.target.value) || 1 })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Frekuensi</label>
                  <select
                    value={newPractice.frequency}
                    onChange={(e) => setNewPractice({ ...newPractice, frequency: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-medium"
                  >
                    <option value="Setiap Hari">Setiap Hari</option>
                    <option value="3x Seminggu">3x Seminggu</option>
                    <option value="2x Seminggu">2x Seminggu</option>
                    <option value="1x Seminggu">1x Seminggu</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Intensitas</label>
                  <select
                    value={newPractice.intensity}
                    onChange={(e) => setNewPractice({ ...newPractice, intensity: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-medium"
                  >
                    <option value="Ringan">Ringan / Pemulihan</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsAssignPracticeOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPractice}
                  className="px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold text-xs shadow-md transition-all disabled:opacity-50"
                >
                  {isSubmittingPractice ? "Menugaskan..." : "Tugaskan Latihan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
