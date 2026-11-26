import { useState } from "react";
import { exerciseAPI } from "../../../services/api";
import { Search, Edit2, Trash2, Plus, X, Activity } from "lucide-react";
import { useToast } from "../../../hooks/useToast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Spinner from "../../../components/common/Spinner";

export default function ExerciseLibrary() {
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("Semua");
  const [formData, setFormData] = useState({
    name: "",
    type: "",
    focusArea: "",
    description: "",
    mappedMetric: "",
    frequency: "",
    intensity: "",
    timeDuration: "",
    typeFitt: "",
    sets: "",
    reps: "",
  });
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState(null);
  const [exerciseToDelete, setExerciseToDelete] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { addToast } = useToast();

  const FILTER_CATEGORIES = ["Semua", "Cardio", "Strength", "Flexibility", "Core"];
  const FOCUS_AREAS = ["Kecepatan", "Kekuatan Kaki", "Keseimbangan", "Fleksibilitas", "Daya Tahan", "Agility"];

  const { data: exercisesData, isLoading: loading } = useQuery({
    queryKey: ['medisExercises'],
    queryFn: () => exerciseAPI.getAll().then(res => res.data)
  });

  const exercises = exercisesData || [];

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const createMutation = useMutation({
    mutationFn: (payload) => exerciseAPI.create(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisExercises'] });
      addToast("Latihan berhasil ditambahkan", "success");
      resetForm();
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menambahkan latihan", "error");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => exerciseAPI.update(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisExercises'] });
      addToast("Latihan berhasil diperbarui", "success");
      resetForm();
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal memperbarui latihan", "error");
    }
  });

  const handleAddExercise = (e) => {
    e.preventDefault();
    const { name, type, focusArea } = formData;
    if (!name.trim() || !type.trim() || !focusArea.trim()) {
      addToast("Lengkapi semua field yang wajib", "error");
      return;
    }

    const payload = {
      name,
      type,
      focusArea,
      description: formData.description || null,
      mappedMetric: formData.mappedMetric || null,
      frequency: formData.frequency || null,
      intensity: formData.intensity || null,
      timeDuration: formData.timeDuration || null,
      typeFitt: formData.typeFitt || null,
      sets: formData.sets ? parseInt(formData.sets) : null,
      reps: formData.reps ? parseInt(formData.reps) : null,
    };

    if (isEditing) {
      updateMutation.mutate({ id: editId, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const resetForm = () => {
    setFormData({ name: "", type: "", focusArea: "", description: "", mappedMetric: "", frequency: "", intensity: "", timeDuration: "", typeFitt: "", sets: "", reps: "" });
    setIsEditing(false);
    setEditId(null);
    setIsModalOpen(false);
  };

  const handleEditClick = (ex) => {
    setFormData({
      name: ex.name || "",
      type: ex.type || "",
      focusArea: ex.focus_area || "",
      description: ex.description || "",
      mappedMetric: ex.mapped_metric || "",
      frequency: ex.frequency || "",
      intensity: ex.intensity || "",
      timeDuration: ex.time_duration || "",
      typeFitt: ex.type_fitt || "",
      sets: ex.sets || "",
      reps: ex.reps || "",
    });
    setIsEditing(true);
    setEditId(ex.id);
    setIsModalOpen(true);
  };

  const confirmDeleteExercise = (ex) => {
    setExerciseToDelete(ex);
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => exerciseAPI.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['medisExercises'] });
      addToast("Latihan berhasil dihapus", "success");
      setExerciseToDelete(null);
    },
    onError: (err) => {
      addToast(err.response?.data?.error || "Gagal menghapus latihan", "error");
    }
  });

  const handleDeleteConfirm = () => {
    if (!exerciseToDelete) return;
    deleteMutation.mutate(exerciseToDelete.id);
  };

  const filteredExercises = exercises.filter(
    (ex) => {
      const matchesSearch = ex.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            ex.focus_area.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = activeFilter === "Semua" || ex.type === activeFilter;
      return matchesSearch && matchesFilter;
    }
  );

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Program Latihan & Library</h1>
        <p className="text-sm text-gray-500 dark:text-gray-200 mt-1">Kelola daftar latihan yang tersedia untuk direkomendasikan kepada atlet.</p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex flex-col h-full">
        <div className="p-6 border-b border-gray-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white whitespace-nowrap">Library Latihan</h3>
          
          <div className="flex flex-col sm:flex-row items-center gap-3 w-full sm:w-auto">
            <div className="flex bg-gray-100 dark:bg-slate-700 p-1 rounded-lg w-full sm:w-auto overflow-x-auto">
              {FILTER_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setActiveFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                    activeFilter === cat ? "bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-sm" : "text-gray-500 dark:text-gray-200 hover:text-gray-700 dark:text-gray-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            
            <div className="relative w-full sm:w-48">
              <Search className="absolute left-2.5 top-2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Cari latihan..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
              />
            </div>

            <button
              onClick={() => setIsModalOpen(true)}
              className="flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-lg text-sm font-bold transition-colors shadow-sm w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah</span>
            </button>
          </div>
        </div>
        
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-sm text-gray-600 dark:text-gray-200">
            <thead className="bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 text-xs text-gray-500 dark:text-gray-200 font-semibold border-b border-gray-100 dark:border-slate-700">
              <tr>
                <th className="px-6 py-4">Nama Latihan</th>
                <th className="px-6 py-4">Kategori</th>
                <th className="px-6 py-4">Area Fokus</th>
                <th className="px-6 py-4">Deskripsi</th>
                <th className="px-6 py-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-700/50">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center">
                    <div className="animate-pulse flex space-x-4 justify-center">
                      <div className="h-4 bg-gray-200 dark:bg-slate-600 rounded w-1/2"></div>
                    </div>
                  </td>
                </tr>
              ) : filteredExercises.length > 0 ? (
                filteredExercises.map((ex) => (
                  <tr key={ex.id} className="hover:bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{ex.name}</td>
                    <td className="px-6 py-4">
                      <span className="px-2.5 py-1 bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-200 rounded-md text-[10px] font-bold uppercase tracking-wider">
                        {ex.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-gray-700 dark:text-gray-200">{ex.focus_area}</td>
                    <td className="px-6 py-4 text-xs text-gray-500 dark:text-gray-200 max-w-xs truncate">{ex.description || "-"}</td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <button 
                          onClick={() => handleEditClick(ex)}
                          className="text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 p-1.5 rounded transition-colors" 
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => confirmDeleteExercise(ex)}
                          className="text-red-500 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 p-1.5 rounded transition-colors" 
                          title="Hapus"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <Activity className="w-10 h-10 text-gray-300 mb-3 animate-bounce" style={{ animationDuration: '3s' }} />
                      <p className="text-gray-500 dark:text-gray-200 font-medium">Tidak ada data latihan.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {exerciseToDelete && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 mb-4 mx-auto">
              <Trash2 className="w-6 h-6 text-red-600 dark:text-red-400" />
            </div>
            
            <div className="text-center mb-6">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Hapus Latihan?</h3>
              <p className="text-sm text-gray-500 dark:text-gray-200">
                Apakah Anda yakin ingin menghapus latihan <strong>{exerciseToDelete.name}</strong> secara permanen? Tindakan ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setExerciseToDelete(null)}
                disabled={deleteMutation.isPending}
                className="flex-1 py-2.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 hover:bg-gray-50 dark:bg-slate-900 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-xl transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteMutation.isPending}
                className="flex-1 flex justify-center items-center py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-xl transition-colors shadow-sm shadow-red-200 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Spinner className="w-4 h-4 mr-2 text-white" />
                    Menghapus...
                  </>
                ) : (
                  "Ya, Hapus"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Form Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm overflow-y-auto">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-2xl w-full p-4 sm:p-6 animate-in fade-in zoom-in duration-200 my-8">
            <div className="flex justify-between items-center mb-4 border-b border-gray-100 dark:border-slate-700 pb-3">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                {isEditing ? 'Edit Latihan' : 'Tambah Latihan Baru'}
              </h3>
              <button onClick={resetForm} className="text-gray-400 hover:text-gray-600 dark:text-gray-200 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddExercise} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Nama Latihan</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                    placeholder="Contoh: Sprint 100m"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Kategori Latihan</label>
                  <select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">-- Pilih Kategori --</option>
                    {FILTER_CATEGORIES.filter(c => c !== "Semua").map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Area Fokus</label>
                  <select
                    name="focusArea"
                    value={formData.focusArea}
                    onChange={handleInputChange}
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">-- Pilih Area --</option>
                    {FOCUS_AREAS.map(a => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Mapped Metric (Opsional)</label>
                <input
                  type="text"
                  name="mappedMetric"
                  value={formData.mappedMetric}
                  onChange={handleInputChange}
                  placeholder="Misal: speed, balance"
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 p-3 rounded-lg border border-gray-100 dark:border-slate-700">
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Frequency</label>
                  <input
                    type="text"
                    name="frequency"
                    value={formData.frequency}
                    onChange={handleInputChange}
                    placeholder="3x/minggu"
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Intensity</label>
                  <select
                    name="intensity"
                    value={formData.intensity}
                    onChange={handleInputChange}
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="">-- Pilih --</option>
                    <option value="Rendah">Rendah</option>
                    <option value="Sedang">Sedang</option>
                    <option value="Tinggi">Tinggi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Time</label>
                  <input
                    type="text"
                    name="timeDuration"
                    value={formData.timeDuration}
                    onChange={handleInputChange}
                    placeholder="45 menit"
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Type</label>
                  <input
                    type="text"
                    name="typeFitt"
                    value={formData.typeFitt}
                    onChange={handleInputChange}
                    placeholder="Sprint..."
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Sets</label>
                  <input
                    type="number"
                    name="sets"
                    value={formData.sets}
                    onChange={handleInputChange}
                    placeholder="3"
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-200 mb-1 uppercase tracking-wider">Reps</label>
                  <input
                    type="number"
                    name="reps"
                    value={formData.reps}
                    onChange={handleInputChange}
                    placeholder="8"
                    className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Deskripsi / Instruksi</label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleInputChange}
                  rows={2}
                  className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                  placeholder="Instruksi singkat..."
                />
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="px-5 py-2 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:bg-slate-600 text-gray-700 dark:text-gray-200 text-sm font-bold rounded-lg transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="flex justify-center items-center px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold rounded-lg transition-colors shadow-sm disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {createMutation.isPending || updateMutation.isPending ? (
                    <>
                      <Spinner className="w-4 h-4 mr-2" />
                      Memproses...
                    </>
                  ) : isEditing ? (
                    "Simpan Perubahan"
                  ) : (
                    "Simpan Latihan"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
