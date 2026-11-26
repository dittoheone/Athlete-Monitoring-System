import { useState, useEffect } from "react";
import { athleteAPI } from "../../../services/api";
import { Users, Eye, Search, Plus, Edit3, Trash2, X, AlertCircle, Download, FileSpreadsheet } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";
import AthleteDetail from "./MedicalAthleteDetail";
import Pagination from "../../../components/common/Pagination";
import { useToast } from "../../../hooks/useToast";
import { generatePDFReport } from "../../../utils/pdfGenerator";
import BulkImportModal from "../../assessments/components/BulkImportModal";

const statusStyles = {
  Prima: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  Fit: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  Underperform: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  Rehabilitasi: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400",
  Cedera: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
};

const POSITION_OPTIONS = ["Striker", "Midfielder", "Defender", "Goalkeeper"];

export default function AthleteList() {
  const queryClient = useQueryClient();
  const { addToast } = useToast();
  const location = useLocation();
  const [selectedAthleteId, setSelectedAthleteId] = useState(location.state?.selectedAthleteId || null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterPos, setFilterPos] = useState("Semua");
  const [filterStatus, setFilterStatus] = useState(location.state?.filterStatus || "Semua");
  const [currentPage, setCurrentPage] = useState(1);
  const limit = 10;
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  useEffect(() => {
    if (location.state?.filterStatus) {
      setFilterStatus(location.state.filterStatus);
    }
  }, [location.state?.filterStatus]);

  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [athleteToDelete, setAthleteToDelete] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    position: "Striker",
    status: "Fit",
    photo_url: ""
  });
  
  const { data, isLoading: loading, error } = useQuery({
    queryKey: ['medisAthletes'],
    queryFn: () => athleteAPI.getAll().then(res => res.data),
    keepPreviousData: true
  });

  const createMutation = useMutation({
    mutationFn: (newAthlete) => athleteAPI.create(newAthlete),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisAthletes'] });
      addToast("Atlet berhasil ditambahkan", "success");
      setIsAdding(false);
      setFormData({ name: "", position: "Striker", status: "Fit", photo_url: "" });
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menambahkan atlet", "error");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => athleteAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisAthletes'] });
      addToast("Data atlet berhasil diperbarui", "success");
      setEditingId(null);
      setFormData({ name: "", position: "Striker", status: "Fit", photo_url: "" });
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal memperbarui data atlet", "error");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => athleteAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisAthletes'] });
      addToast("Atlet berhasil dihapus", "success");
      setAthleteToDelete(null);
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menghapus atlet", "error");
    }
  });

  const handleExportPDF = () => {
    const columns = [
      { header: "Nama Atlet", dataKey: "name" },
      { header: "Posisi", dataKey: "position" },
      { header: "Status Medis", dataKey: "status" },
      { header: "Terakhir Diperiksa", dataKey: "lastAssessment" },
      { header: "Keterangan Medis", dataKey: "notes" }
    ];

    const athletes = data?.data || data || [];
    const reportData = athletes.map(a => ({
      name: a.name,
      position: a.position,
      status: a.status || "Fit",
      lastAssessment: a.last_assessment_date ? new Date(a.last_assessment_date).toLocaleDateString("id-ID") : "-",
      notes: a.status === "Cedera" ? "Dalam pantauan ketat medis" : a.status === "Rehabilitasi" ? "Proses pemulihan fisioterapi" : "Kondisi siap bertanding"
    }));

    generatePDFReport("Rekam Medis & Status Fisik Tim", columns, reportData, "Laporan_Medis_Tim_AMS.pdf");
    addToast("Laporan medis tim berhasil diunduh!", "success");
  };

  const athletes = data?.data || data || [];
  
  const filteredAthletesAll = athletes.filter(athlete => {
    const matchesSearch = athlete.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          athlete.position.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          athlete.status.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesPos = filterPos === "Semua" || athlete.position === filterPos;
    const matchesStatus = filterStatus === "Semua" || athlete.status === filterStatus;
    return matchesSearch && matchesPos && matchesStatus;
  });
  
  const totalPages = Math.ceil(filteredAthletesAll.length / limit) || 1;
  const filteredAthletes = filteredAthletesAll.slice((currentPage - 1) * limit, currentPage * limit);

  const startEdit = (athlete) => {
    setEditingId(athlete.id);
    setFormData({
      name: athlete.name,
      position: athlete.position,
      status: athlete.status,
      photo_url: athlete.photo_url || ""
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      addToast("Nama atlet wajib diisi", "error");
      return;
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 max-w-7xl mx-auto">
        <div className="w-48 h-8 bg-gray-200 dark:bg-slate-600 rounded animate-pulse mb-6"></div>
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-white dark:bg-slate-800 rounded-lg animate-pulse border border-gray-100 dark:border-slate-700"></div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 text-red-700 dark:text-red-400 border border-red-200 rounded-lg bg-red-50 dark:bg-red-900/30 max-w-7xl mx-auto">
        {error}
      </div>
    );
  }

  if (selectedAthleteId) {
    return (
      <AthleteDetail
        athleteId={selectedAthleteId}
        onBack={() => {
          setSelectedAthleteId(null);
          if (location.state?.selectedAthleteId) {
            window.history.replaceState({}, document.title);
          }
        }}
      />
    );
  }

  return (
    <div className="max-w-7xl mx-auto relative">
      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manajemen Atlet (Medis)</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Pantau, edit, dan perbarui status medis seluruh atlet di tim.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => setIsBulkImportOpen(true)}
            className="flex items-center px-4 py-2 text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-xl text-sm font-bold shadow-sm transition-all"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Impor Massal Asesmen
          </button>

          <button
            onClick={handleExportPDF}
            className="flex items-center px-4 py-2 text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 rounded-xl text-sm font-bold shadow-sm transition-all border border-gray-200 dark:border-slate-600"
          >
            <Download className="w-4 h-4 mr-2 text-blue-600 dark:text-blue-400" />
            Unduh Laporan Medis
          </button>

          <button
            onClick={() => {
              setIsAdding(true);
              setEditingId(null);
              setFormData({ name: "", position: "Striker", status: "Fit", photo_url: "" });
            }}
            className="flex items-center px-4 py-2 text-white bg-blue-600 rounded-xl hover:bg-blue-700 text-sm font-bold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4 mr-2" />
            Tambah Atlet
          </button>
        </div>
      </div>

      <div className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white dark:bg-slate-800 p-4 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
          <select
            value={filterPos}
            onChange={(e) => setFilterPos(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-white"
          >
            <option value="Semua">Semua Posisi</option>
            <option value="Striker">Striker</option>
            <option value="Midfielder">Midfielder</option>
            <option value="Defender">Defender</option>
            <option value="Goalkeeper">Goalkeeper</option>
          </select>
          
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-white"
          >
            <option value="Semua">Semua Status</option>
            <option value="Prima">Prima</option>
            <option value="Fit">Fit</option>
            <option value="Pemulihan">Pemulihan</option>
            <option value="Rehabilitasi">Rehabilitasi</option>
            <option value="Underperform">Underperform</option>
            <option value="Cedera">Cedera</option>
          </select>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Cari atlet, posisi, atau status..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-slate-900 dark:border-slate-600 dark:text-white truncate"
          />
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50/50 dark:bg-slate-700/50 border-b border-gray-100 dark:border-slate-700 text-gray-400 font-semibold uppercase text-[11px] tracking-wider">
                <th className="px-6 py-4">Nama Atlet</th>
                <th className="px-6 py-4">Posisi</th>
                <th className="px-6 py-4">Status Kesiapan</th>
                <th className="px-6 py-4">Terakhir Diasses</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-700">
              {filteredAthletes.map((athlete) => (
                <tr key={athlete.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-700/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-gray-900 dark:text-white flex items-center gap-3">
                    {athlete.photo_url ? (
                      <img src={athlete.photo_url} alt={athlete.name} className="w-8 h-8 rounded-full object-cover border border-gray-200 dark:border-slate-600" />
                    ) : (
                      <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center font-bold text-xs">
                        {athlete.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    {athlete.name}
                  </td>
                  <td className="px-6 py-4 text-gray-600 dark:text-gray-300">{athlete.position}</td>
                  <td className="px-6 py-4">
                    <span
                      className={`px-3 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase ${
                        statusStyles[athlete.status] || "bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200"
                      }`}
                    >
                      {athlete.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                    {athlete.last_assessment_date 
                      ? new Date(athlete.last_assessment_date).toLocaleDateString('id-ID') 
                      : '-'}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex items-center justify-center space-x-2">
                      <button
                        onClick={() => setSelectedAthleteId(athlete.id)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-lg transition-colors"
                        title="Lihat Detail & Rekomendasi Latihan"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => startEdit(athlete)}
                        className="p-1.5 text-gray-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/30 rounded-lg transition-colors"
                        title="Edit Atlet"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setAthleteToDelete(athlete)}
                        className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors"
                        title="Hapus Atlet"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredAthletes.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                    <Users className="w-12 h-12 mx-auto mb-4 text-gray-400 opacity-50" />
                    <p>Tidak ada atlet yang cocok dengan pencarian Anda.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <Pagination 
          currentPage={currentPage} 
          totalPages={totalPages} 
          onPageChange={setCurrentPage} 
        />
      </div>

      {/* Add / Edit Modal */}
      {(isAdding || editingId !== null) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-md shadow-xl border border-gray-100 dark:border-slate-700">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {editingId ? "Edit Data Atlet" : "Tambah Atlet Baru"}
              </h3>
              <button
                onClick={() => { setIsAdding(false); setEditingId(null); }}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Masukkan nama atlet"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:border-blue-500 bg-white dark:bg-slate-900 text-gray-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                  Posisi
                </label>
                <select
                  value={formData.position}
                  onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-xl text-sm focus:outline-none focus:border-blue-500 bg-white dark:bg-slate-900 text-gray-900 dark:text-white"
                >
                  {POSITION_OPTIONS.map(pos => (
                    <option key={pos} value={pos}>{pos}</option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setIsAdding(false); setEditingId(null); }}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-4 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors disabled:opacity-50"
                >
                  {createMutation.isPending || updateMutation.isPending ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {athleteToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-xl border border-gray-100 dark:border-slate-700 text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-3 animate-bounce" />
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-1">Hapus Atlet?</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
              Apakah Anda yakin ingin menghapus <b>{athleteToDelete.name}</b>? Data penilaian tidak akan hilang namun atlet tidak aktif lagi.
            </p>
            <div className="flex justify-center gap-3">
              <button
                onClick={() => setAthleteToDelete(null)}
                className="flex-1 px-4 py-2 text-sm font-semibold text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                onClick={() => deleteMutation.mutate(athleteToDelete.id)}
                disabled={deleteMutation.isPending}
                className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors disabled:opacity-50"
              >
                {deleteMutation.isPending ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['medisAthletes'] })}
        athletes={data || []}
      />
    </div>
  );
}
