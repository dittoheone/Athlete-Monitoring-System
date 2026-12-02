import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { athleteAPI } from "../../../services/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Users,
  Plus,
  Edit3,
  Trash2,
  AlertCircle,
  MapPin,
  Calendar,
  Search,
  Camera,
  FileSpreadsheet,
  Eye,
} from "lucide-react";
import { useToast } from "../../../hooks/useToast";
import { useAuth } from "../../../context/AuthContexts";
import Pagination from "../../../components/common/Pagination";
import BulkImportModal from "../../assessments/components/BulkImportModal";

const POSITION_OPTIONS = ["Striker", "Midfielder", "Defender", "Goalkeeper"];

export default function AthleteManagement() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [athleteToDelete, setAthleteToDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState(location.state?.filterStatus || "Semua");
  const [filterPos, setFilterPos] = useState("Semua");
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);

  useEffect(() => {
    if (location.state?.filterStatus) {
      setFilterStatus(location.state.filterStatus);
    }
  }, [location.state?.filterStatus]);
  const [formData, setFormData] = useState({
    name: "",
    position: "Striker",
    status: "Fit",
    photo_url: ""
  });
  const { addToast } = useToast();

  const { data: athletes, isLoading, error } = useQuery({
    queryKey: ['athletes'],
    queryFn: () => athleteAPI.getAll().then(res => res.data)
  });

  const createMutation = useMutation({
    mutationFn: (data) => athleteAPI.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['athletes'] });
      addToast("Atlet berhasil ditambahkan", "success");
      setIsAdding(false);
      setFormData({ name: "", position: "Striker", status: "Fit" });
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menambahkan atlet", "error");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => athleteAPI.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['athletes'] });
      addToast("Data atlet berhasil diperbarui", "success");
      setEditingId(null);
      setFormData({ name: "", position: "Striker", status: "Fit" });
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal memperbarui atlet", "error");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => athleteAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['athletes'] });
      addToast("Atlet berhasil dihapus", "success");
      setAthleteToDelete(null);
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menghapus atlet", "error");
    }
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, photo_url: reader.result }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAdd = () => {
    if (!formData.name.trim()) {
      addToast("Nama wajib diisi", "error");
      return;
    }
    createMutation.mutate({
      name: formData.name,
      position: formData.position,
      photo_url: formData.photo_url
    });
  };

  const handleEdit = (id) => {
    if (!formData.name.trim()) {
      addToast("Nama wajib diisi", "error");
      return;
    }
    updateMutation.mutate({
      id,
      data: {
        name: formData.name,
        position: formData.position,
        status: formData.status,
        photo_url: formData.photo_url
      }
    });
  };

  const executeDeleteAthlete = () => {
    if (athleteToDelete) {
      deleteMutation.mutate(athleteToDelete.id);
    }
  };

  const startEdit = (athlete) => {
    setEditingId(athlete.id);
    setFormData({
      name: athlete.name,
      position: athlete.position,
      status: athlete.status,
      photo_url: athlete.photo_url || ""
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="p-6 bg-white dark:bg-slate-800 rounded-lg animate-pulse border border-gray-100 dark:border-slate-700">
            <div className="w-1/4 h-4 mb-4 bg-gray-200 dark:bg-slate-600 rounded"></div>
            <div className="w-1/2 h-3 bg-gray-200 dark:bg-slate-600 rounded"></div>
          </div>
        ))}
      </div>
    );
  }

  const athleteList = Array.isArray(athletes) ? athletes : (athletes?.data || []);
  const filteredAthletes = athleteList.filter(athlete => {
    const matchSearch = athlete.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        athlete.position.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = filterStatus === "Semua" || athlete.status === filterStatus;
    const matchPos = filterPos === "Semua" || athlete.position === filterPos;
    return matchSearch && matchStatus && matchPos;
  });

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Manajemen Atlet
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-200">
            Kelola data atlet, posisi, dan pantau status keseluruhan mereka.
          </p>
        </div>
        {(user?.role === "medis" || user?.role === "pelatih" || user?.role === "admin") && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setIsBulkImportOpen(true)}
              className="flex items-center px-4 py-2 text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 rounded-lg text-sm font-bold shadow-sm transition-all"
            >
              <FileSpreadsheet className="w-4 h-4 mr-2" />
              Impor Massal Asesmen
            </button>
            <button
              onClick={() => setIsAdding(true)}
              className="flex items-center px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 text-sm font-bold shadow-sm transition-all"
            >
              <Plus className="w-4 h-4 mr-2" />
              Tambah Atlet
            </button>
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-800 p-4 border border-gray-200 dark:border-slate-600 rounded-xl shadow-sm mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={filterPos}
            onChange={(e) => setFilterPos(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white dark:bg-slate-900 dark:border-slate-600 dark:text-white focus:outline-none focus:border-blue-500 font-medium"
          >
            <option value="Semua">Semua Posisi</option>
            <option value="Goalkeeper">Penjaga Gawang (Goalkeeper)</option>
            <option value="Defender">Bek (Defender)</option>
            <option value="Midfielder">Gelandang (Midfielder)</option>
            <option value="Striker">Penyerang (Striker)</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white dark:bg-slate-900 dark:border-slate-600 dark:text-white focus:outline-none focus:border-blue-500 font-medium"
          >
            <option value="Semua">Semua Status</option>
            <option value="Prima">Prima</option>
            <option value="Fit">Fit</option>
            <option value="Underperform">Underperform</option>
            <option value="Rehabilitasi">Rehabilitasi</option>
            <option value="Cedera">Cedera</option>
          </select>
        </div>

        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari nama atau posisi..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-slate-900 dark:border-slate-600 dark:text-white truncate"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-center px-4 py-3 mb-6 text-red-700 dark:text-red-400 border border-red-200 rounded-xl bg-red-50 dark:bg-red-900/30 text-sm font-medium">
          <AlertCircle className="w-5 h-5 mr-2" />
          Gagal memuat data atlet.
        </div>
      )}

      {/* Add Form Modal */}
      {isAdding && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-6 border-b border-gray-100 dark:border-slate-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                Tambah Atlet Baru
              </h3>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-600 dark:text-gray-200">
                    Nama Lengkap <span className="text-red-500 dark:text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none transition-shadow dark:bg-slate-900 dark:text-white truncate"
                    placeholder="Masukkan nama atlet..."
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block mb-1 text-xs font-semibold text-gray-600 dark:text-gray-200">
                    Foto Atlet
                  </label>
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-full overflow-hidden border border-gray-200 dark:border-slate-600 bg-gray-50 dark:bg-slate-900 flex items-center justify-center">
                      {formData.photo_url ? (
                        <img src={formData.photo_url} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-6 h-6 text-gray-400" />
                      )}
                    </div>
                    <input
                      type="file"
                      onChange={handleImageUpload}
                      accept="image/*"
                      className="text-sm text-gray-500 dark:text-gray-200 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 dark:bg-blue-900/30 file:text-blue-700 dark:text-blue-400 hover:file:bg-blue-100 dark:bg-blue-900/30 dark:border-slate-600 truncate"
                    />
                  </div>
                </div>
                <div>
                  <label className="block mb-1 text-xs font-semibold text-gray-600 dark:text-gray-200">
                    Posisi
                  </label>
                  <select
                    name="position"
                    value={formData.position}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none transition-shadow dark:bg-slate-900 dark:text-white"
                  >
                    {POSITION_OPTIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 dark:border-slate-700 flex justify-end space-x-3 bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50">
              <button
                onClick={() => {
                  setIsAdding(false);
                  setFormData({ name: "", position: "Striker", status: "Fit" });
                }}
                className="px-5 py-2 text-sm font-bold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:bg-slate-600 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleAdd}
                disabled={createMutation.isPending}
                className="px-5 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {createMutation.isPending ? "Menyimpan..." : "Simpan Atlet"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grid view for athletes */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filteredAthletes.map((athlete) => (
          <div
            key={athlete.id}
            className="p-6 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-2xl shadow-sm hover:shadow-md transition-shadow relative overflow-hidden"
          >
            {/* Top right actions */}
            <div className="absolute top-4 right-4 flex space-x-2">
              <button
                onClick={() => navigate(`/dashboard/athletes/${athlete.id}-${athlete.name.toLowerCase().replace(/\s+/g, '-')}`)}
                className="p-1.5 text-gray-400 hover:text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
                title="Lihat Profil & Riwayat Asesmen"
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                onClick={() => startEdit(athlete)}
                className="p-1.5 text-gray-400 hover:text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 rounded-lg transition-colors"
                title="Edit Atlet"
              >
                <Edit3 className="w-4 h-4" />
              </button>
              <button
                onClick={() => setAthleteToDelete(athlete)}
                className="p-1.5 text-gray-400 hover:text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded-lg transition-colors"
                title="Hapus Atlet"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-start mb-4">
              {athlete.photo_url ? (
                <img src={athlete.photo_url} alt={athlete.name} className="w-12 h-12 rounded-full object-cover mr-4 border border-gray-200 dark:border-slate-600" />
              ) : (
                <div className="w-12 h-12 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center font-bold text-lg mr-4 border border-blue-100">
                  {athlete.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">
                  {athlete.name}
                </h3>
                <span className="inline-block px-2 py-0.5 mt-1 text-[10px] font-bold tracking-wider text-blue-700 dark:text-blue-400 uppercase bg-blue-100 dark:bg-blue-900/30 rounded">
                  {athlete.position}
                </span>
              </div>
            </div>

            {editingId === athlete.id ? (
              <div className="mt-4 p-4 bg-gray-50 dark:bg-slate-900 rounded-xl border border-gray-200 dark:border-slate-600">
                <div className="space-y-3 mb-4">
                  <div>
                    <label className="block mb-1 text-[10px] font-bold text-gray-500 dark:text-gray-200 uppercase tracking-wider">Name</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 dark:bg-slate-900 dark:border-slate-600 dark:text-white truncate"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[10px] font-bold text-gray-500 dark:text-gray-200 uppercase tracking-wider">Photo URL</label>
                    <input
                      type="file"
                      onChange={handleImageUpload}
                      accept="image/*"
                      className="w-full px-3 py-1.5 text-xs border border-gray-300 rounded dark:bg-slate-900 dark:border-slate-600 dark:text-white truncate"
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-[10px] font-bold text-gray-500 dark:text-gray-200 uppercase tracking-wider">Position</label>
                    <select
                      name="position"
                      value={formData.position}
                      onChange={handleInputChange}
                      className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded focus:ring-1 focus:ring-blue-500 dark:bg-slate-900 dark:border-slate-600 dark:text-white"
                    >
                      {POSITION_OPTIONS.map((pos) => (
                        <option key={pos} value={pos}>
                          {pos}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex justify-end space-x-2">
                  <button
                    onClick={() => setEditingId(null)}
                    className="px-3 py-1.5 text-xs font-bold text-gray-600 dark:text-gray-200 bg-white dark:bg-slate-800 border border-gray-300 rounded hover:bg-gray-50 dark:bg-slate-900"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => handleEdit(athlete.id)}
                    disabled={updateMutation.isPending}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50"
                  >
                    {updateMutation.isPending ? "Menyimpan..." : "Simpan"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-4 pt-4 border-t border-gray-50 space-y-3">
                <div className="flex items-center text-sm text-gray-600 dark:text-gray-200">
                  <Calendar className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-xs">
                    Assessment Terakhir:{" "}
                    <strong className="text-gray-900 dark:text-white">
                      {athlete.last_assessment_date
                        ? new Date(athlete.last_assessment_date).toLocaleDateString("id-ID")
                        : "Belum Ada"}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-600 dark:text-gray-200">
                  <Activity className="w-4 h-4 mr-2 text-gray-400" />
                  <span className="text-xs">
                    Status:{" "}
                    <span
                      className={`font-bold ${
                        athlete.status === "Prima" || athlete.status === "Fit"
                          ? "text-green-600 dark:text-green-400"
                          : athlete.status === "Underperform"
                          ? "text-orange-600"
                          : "text-red-600 dark:text-red-400"
                      }`}
                    >
                      {athlete.status}
                    </span>
                  </span>
                </div>
              </div>
            )}
          </div>
        ))}

        {athletes?.length === 0 && !isAdding && (
          <div className="col-span-full py-12 text-center bg-gray-50 dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-700 border-dashed">
            <Users className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-500 dark:text-gray-200 font-medium">Belum ada atlet di tim ini.</p>
            {(user?.role === "medis" || user?.role === "pelatih" || user?.role === "admin") && (
              <button
                onClick={() => setIsAdding(true)}
                className="mt-4 px-4 py-2 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 font-bold rounded-lg hover:bg-blue-100 dark:bg-blue-900/30 transition-colors text-sm"
              >
                Tambah Atlet Pertama
              </button>
            )}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {athleteToDelete && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-sm w-full overflow-hidden transform transition-all">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Hapus Atlet?</h3>
              <p className="text-sm text-gray-500 dark:text-gray-200 mb-6">
                Apakah Anda yakin ingin menghapus <strong>{athleteToDelete.name}</strong> secara permanen? Tindakan ini tidak dapat dibatalkan dan semua data historis atlet akan hilang.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setAthleteToDelete(null)}
                  className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl hover:bg-gray-200 dark:bg-slate-600 transition-colors text-sm"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteAthlete}
                  disabled={deleteMutation.isPending}
                  className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-sm shadow-red-200 text-sm disabled:opacity-50"
                >
                  {deleteMutation.isPending ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      <BulkImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ['athletes'] })}
        athletes={athletes || []}
      />
    </div>
  );
}

function Activity(props) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  );
}
