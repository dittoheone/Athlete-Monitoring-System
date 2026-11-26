import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import api, { supportAPI } from "../../../services/api";
import { Plus, Search, Filter, MoreVertical, Edit2, Trash2, KeyRound, AlertCircle, CheckCircle } from "lucide-react";
import { useToast } from "../../../hooks/useToast";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Pagination from "../../../components/common/Pagination";

export default function UserManagement() {
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [isAdding, setIsAdding] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [activeTicket, setActiveTicket] = useState(null);
  const [userToDelete, setUserToDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("Semua Peran");
  const [statusFilter, setStatusFilter] = useState("all");
  const { addToast } = useToast();

  const [currentPage, setCurrentPage] = useState(1);
  const limit = 10;
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    role: "medis",
    teamIds: [],
    is_active: true,
  });

  const { data: usersData, isLoading: loadingUsers } = useQuery({
    queryKey: ['adminUsers'],
    queryFn: () => api.get("/admin/users").then(res => res.data),
    keepPreviousData: true
  });

  const { data: teamsData, isLoading: loadingTeams } = useQuery({
    queryKey: ['adminTeams'],
    queryFn: () => api.get("/admin/teams").then(res => res.data)
  });

  const users = usersData?.data || usersData || [];
  const teams = teamsData || [];
  const loading = loadingUsers || loadingTeams;

  useEffect(() => {
    if (!location.state) return;

    if (location.state.action === 'edit_user' || (location.state.email && !location.state.prefillData)) {
      const targetEmail = location.state.email?.toLowerCase().trim();
      const targetTicketId = location.state.ticketId;

      if (users.length > 0) {
        const found = users.find(u => u.email?.toLowerCase().trim() === targetEmail);
        if (found) {
          handleEditClick(found);
          if (targetTicketId) {
            setActiveTicket({
              id: targetTicketId,
              action: 'edit_user',
              name: found.name,
              email: found.email
            });
          }
          addToast(`Membuka form edit akun & reset sandi untuk: ${found.name}`, "info");
        } else {
          addToast(`Pengguna dengan email "${targetEmail}" tidak ditemukan dalam sistem.`, "error");
          setSearchTerm(targetEmail || "");
        }
        navigate(location.pathname, { replace: true, state: {} });
      }
    } else if (location.state.action === 'create_account' || location.state.prefillData) {
      const data = location.state.prefillData || {};
      setFormData({
        name: data.name || "",
        email: data.email || "",
        password: "",
        role: data.role || "medis",
        teamIds: [],
        is_active: true
      });
      setEditingUserId(null);
      setIsAdding(true);
      if (location.state.ticketId) {
        setActiveTicket({
          id: location.state.ticketId,
          action: 'create_account',
          name: data.name,
          email: data.email
        });
      }
      addToast(`Membuka form pembuatan akun baru untuk: ${data.name || data.email}`, "info");
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.state, users, navigate]);

  const createMutation = useMutation({
    mutationFn: (data) => api.post("/admin/users", data),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      addToast("Akun berhasil dibuat", "success");
      
      if (activeTicket?.id) {
        try {
          await supportAPI.resolve(activeTicket.id, 'process_account');
          addToast(`Tiket #${activeTicket.id} otomatis ditandai selesai!`, "success");
          queryClient.invalidateQueries({ queryKey: ['adminSupportTickets'] });
        } catch (e) {
          console.error("Failed to auto-resolve ticket:", e);
        }
      }
      resetForm();
    },
    onError: (error) => {
      console.error("Failed to save user:", error);
      addToast(error.response?.data?.error || "Gagal menyimpan data", "error");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => api.put(`/admin/users/${id}`, data),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      addToast("Akun berhasil diperbarui", "success");

      if (activeTicket?.id) {
        try {
          await supportAPI.resolve(activeTicket.id, 'reset_password');
          addToast(`Tiket #${activeTicket.id} (Ubah Kata Sandi) otomatis ditandai selesai!`, "success");
          queryClient.invalidateQueries({ queryKey: ['adminSupportTickets'] });
        } catch (e) {
          console.error("Failed to auto-resolve ticket:", e);
        }
      }
      resetForm();
    },
    onError: (error) => {
      console.error("Failed to save user:", error);
      addToast(error.response?.data?.error || "Gagal menyimpan data", "error");
    }
  });

  const handleCreateOrUpdateUser = async (e) => {
    e.preventDefault();
    if (editingUserId) {
      updateMutation.mutate({ id: editingUserId, data: formData });
    } else {
      createMutation.mutate(formData);
    }
  };

  const handleEditClick = (user) => {
    setEditingUserId(user.id);
    setFormData({
      name: user.name,
      email: user.email,
      password: "", // Leave blank for now, or could just omit
      role: user.role,
      teamIds: user.teams ? user.teams.map(t => t.id) : [],
      is_active: user.is_active,
    });
    setIsAdding(true);
  };

  const confirmDeleteUser = (user) => {
    setUserToDelete(user);
  };

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/admin/users/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminUsers'] });
      addToast("Pengguna berhasil dihapus", "success");
      setUserToDelete(null);
    },
    onError: (error) => {
      console.error("Failed to delete user:", error);
      addToast("Gagal menghapus pengguna", "error");
    }
  });

  const executeDeleteUser = () => {
    if (!userToDelete) return;
    deleteMutation.mutate(userToDelete.id);
  };

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      password: "",
      role: "medis",
      teamIds: [],
      is_active: true,
    });
    setEditingUserId(null);
    setIsAdding(false);
    setActiveTicket(null);
  };

  const filteredUsersAll = users.filter(user => {
    const matchSearch = user.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                        user.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchRole = roleFilter === "Semua Peran" || user.role === roleFilter.toLowerCase();
    
    let matchStatus = true;
    if (statusFilter === 'active') matchStatus = user.is_active === true;
    if (statusFilter === 'inactive') matchStatus = user.is_active === false;
    
    return matchSearch && matchRole && matchStatus;
  });

  const totalPages = Math.ceil(filteredUsersAll.length / limit) || 1;
  const filteredUsers = filteredUsersAll.slice((currentPage - 1) * limit, currentPage * limit);

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Manajemen Pengguna & Hak Akses</h1>
          <p className="text-sm text-gray-500 dark:text-gray-200 mt-1">Kelola akun staf medis dan pelatih di seluruh tim.</p>
        </div>
        {!isAdding && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-bold shadow-sm"
          >
            <Plus className="w-4 h-4 mr-2" />
            Tambah Pengguna Baru
          </button>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {isAdding && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden animate-in fade-in zoom-in duration-200 max-h-[90vh] flex flex-col">
            <div className="p-6 border-b border-gray-100 dark:border-slate-700 flex justify-between items-center bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                  {editingUserId ? "Edit Akun Pengguna" : "Buat Akun Baru"}
                </h3>
                {activeTicket && (
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-0.5 flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Tindak lanjut Tiket #{activeTicket.id}: {activeTicket.action === 'edit_user' ? 'Reset Kata Sandi Pengguna' : 'Pendaftaran Akun Baru'}
                  </p>
                )}
              </div>
            </div>
            <div className="p-6 overflow-y-auto">
              <form id="user-form" onSubmit={handleCreateOrUpdateUser} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Alamat Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">
                    {editingUserId 
                      ? (activeTicket?.action === 'edit_user' ? "Password Baru (Wajib diisi untuk reset kata sandi)" : "Password Baru (Kosongkan jika tidak diubah)") 
                      : "Password Sementara"}
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUserId ? (activeTicket?.action === 'edit_user' ? "Masukkan kata sandi baru untuk pengguna ini..." : "Biarkan kosong jika tidak diubah") : "Minimal 6 karakter"}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white truncate"
                    required={!editingUserId || Boolean(activeTicket?.action === 'edit_user')}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Peran Akses</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="medis">Tim Medis</option>
                    <option value="pelatih">Pelatih</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Alokasi Tim</label>
                  <select
                    multiple
                    value={formData.teamIds}
                    onChange={(e) => setFormData({ 
                      ...formData, 
                      teamIds: Array.from(e.target.selectedOptions, option => option.value)
                    })}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 h-24 dark:bg-slate-900 dark:text-white"
                    required
                  >
                    {teams.map(t => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-gray-400 mt-1">Tahan Ctrl/Cmd untuk memilih beberapa tim.</p>
                </div>
                {editingUserId && (
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-1">Status Akun</label>
                    <select
                      value={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'true' })}
                      className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-md text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
                    >
                      <option value="true">Aktif</option>
                      <option value="false">Nonaktif (Suspend)</option>
                    </select>
                  </div>
                )}
              </form>
            </div>
            <div className="px-6 py-4 border-t border-gray-100 dark:border-slate-700 flex justify-end space-x-3 bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 mt-auto">
              <button
                type="button"
                onClick={resetForm}
                className="px-5 py-2 text-sm font-bold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:bg-slate-600 transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                form="user-form"
                className="px-5 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
              >
                {editingUserId 
                  ? (activeTicket ? "Simpan & Selesaikan Tiket" : "Simpan Perubahan") 
                  : (activeTicket ? "Buat Akun & Selesaikan Tiket" : "Simpan & Buat Akun")}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input 
              type="text" 
              placeholder="Cari pengguna..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:bg-white dark:bg-slate-800 focus:border-blue-500 transition-colors dark:text-white truncate"
            />
          </div>
          
          <div className="flex space-x-3">
            <select 
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
            >
              <option value="Semua Peran">Semua Peran</option>
              <option value="Medis">Tim Medis</option>
              <option value="Pelatih">Pelatih</option>
            </select>
            <select 
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:border-blue-500 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">Semua Status</option>
              <option value="active">Status Aktif</option>
              <option value="inactive">Status Nonaktif</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 dark:text-gray-200">
            <thead className="bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 text-xs text-gray-500 dark:text-gray-200 font-semibold border-b border-gray-100 dark:border-slate-700">
              <tr>
                <th className="px-6 py-4">Pengguna</th>
                <th className="px-6 py-4">Peran</th>
                <th className="px-6 py-4">Tim Alokasi</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 dark:divide-slate-700/50">
              {loading ? (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center">
                    <div className="animate-pulse h-4 bg-gray-200 dark:bg-slate-600 rounded w-1/4 mx-auto"></div>
                  </td>
                </tr>
              ) : filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900 dark:text-white">{user.name}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-200">{user.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider
                        ${user.role === 'medis' ? 'bg-indigo-100 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400' : 'bg-orange-100 dark:bg-orange-900/30 text-orange-700'}`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-slate-700 px-2 py-1 rounded-md text-xs">
                        {user.teams?.length > 0 ? user.teams.map(t => t.name).join(', ') : "-"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      {user.is_active ? (
                        <span className="inline-flex items-center px-2 py-1 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-[10px] font-bold rounded-full uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1.5"></span>
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-1 bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-[10px] font-bold rounded-full uppercase tracking-wider">
                          <span className="w-1.5 h-1.5 bg-red-500 rounded-full mr-1.5"></span>
                          Nonaktif
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end space-x-2">
                        <button onClick={() => handleEditClick(user)} className="p-1.5 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:bg-blue-900/30 rounded transition-colors" title="Edit">
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button onClick={() => confirmDeleteUser(user)} className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:bg-red-900/30 rounded transition-colors" title="Hapus">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="px-6 py-8 text-center text-gray-500 dark:text-gray-200">
                    Tidak ada pengguna yang cocok dengan pencarian.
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

      {/* Delete Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl max-w-sm w-full overflow-hidden transform transition-all">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                <Trash2 className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">Hapus Pengguna?</h3>
              <p className="text-sm text-gray-500 dark:text-gray-200 mb-6">
                Apakah Anda yakin ingin menghapus <strong>{userToDelete.name}</strong> secara permanen? Tindakan ini tidak dapat dibatalkan.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setUserToDelete(null)}
                  className="flex-1 py-2.5 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl hover:bg-gray-200 dark:bg-slate-600 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={executeDeleteUser}
                  className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 transition-colors shadow-sm shadow-red-200"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
