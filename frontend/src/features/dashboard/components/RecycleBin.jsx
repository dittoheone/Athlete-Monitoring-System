import React, { useState, useEffect } from "react";
import { Recycle, RotateCcw, AlertCircle, RefreshCw, Search, ArrowUpDown, Filter, Layers, Trash2, Info, Clock, AlertTriangle } from "lucide-react";
import { recycleBinAPI } from "../../../services/api";

const RecycleBin = ({ addToast }) => {
  const [activeTab, setActiveTab] = useState("all");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [sortBy, setSortBy] = useState("date"); // "date", "type", "name"

  const tabs = [
    { id: "all", label: "Semua Item" },
    { id: "users", label: "Pengguna" },
    { id: "athletes", label: "Atlet" },
    { id: "teams", label: "Tim" },
    { id: "injuries", label: "Cedera" },
    { id: "exercises", label: "Program Latihan" },
    { id: "schedules", label: "Jadwal" },
  ];

  const fetchItems = async () => {
    setLoading(true);
    try {
      const response = await recycleBinAPI.getItems(activeTab);
      setItems(response.data);
    } catch (error) {
      console.error(error);
      addToast("Gagal memuat data Recycle Bin", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [activeTab]);

  const handleRestore = async (item) => {
    if (!window.confirm(`Apakah Anda yakin ingin memulihkan "${item.name}"?`)) return;
    try {
      const targetType = item.item_type || activeTab;
      await recycleBinAPI.restoreItem(targetType, item.id);
      addToast("Item berhasil dipulihkan", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      addToast("Gagal memulihkan item", "error");
    }
  };

  const handlePermanentDelete = async (item) => {
    const confirmMsg = `PERINGATAN:\nItem "${item.name}" (${item.type_label || item.item_type}) akan DIHAPUS PERMANEN dari database dan tidak dapat dipulihkan kembali.\n\nApakah Anda yakin ingin menghapus secara permanen?`;
    if (!window.confirm(confirmMsg)) return;
    try {
      const targetType = item.item_type || activeTab;
      const res = await recycleBinAPI.permanentDelete(targetType, item.id);
      addToast(res.data.message || "Item berhasil dihapus secara permanen", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      addToast(error.response?.data?.error || "Gagal menghapus item secara permanen", "error");
    }
  };

  const handleEmptyBin = async () => {
    const currentTabLabel = tabs.find(t => t.id === activeTab)?.label || "Semua Item";
    const confirmMsg = `PERINGATAN KERAS:\nSeluruh item terhapus dalam kategori [${currentTabLabel}] (${sortedItems.length} item) akan DIHAPUS PERMANEN dari database secara permanen.\n\nTindakan ini TIDAK DAPAT DIBATALKAN. Apakah Anda yakin ingin melanjutkan?`;
    if (!window.confirm(confirmMsg)) return;

    try {
      const res = await recycleBinAPI.emptyBin(activeTab);
      addToast(res.data.message || "Keranjang sampah berhasil dikosongkan", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      addToast(error.response?.data?.error || "Gagal mengosongkan keranjang sampah", "error");
    }
  };

  const handleCleanupExpired = async () => {
    if (!window.confirm("Jalankan pembersihan otomatis untuk seluruh item yang berada di Recycle Bin lebih dari 30 hari?")) return;
    try {
      const res = await recycleBinAPI.cleanupExpired(30);
      addToast(res.data.message || "Pembersihan item kedaluwarsa selesai", "success");
      fetchItems();
    } catch (error) {
      console.error(error);
      addToast("Gagal membersihkan item kedaluwarsa", "error");
    }
  };

  const getBadgeStyle = (type) => {
    switch (type) {
      case 'users': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'athletes': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'teams': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800';
      case 'injuries': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 border-rose-200 dark:border-rose-800';
      case 'exercises': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      case 'schedules': return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300 border-cyan-200 dark:border-cyan-800';
      default: return 'bg-gray-100 text-gray-700 dark:bg-slate-800 dark:text-gray-300 border-gray-200 dark:border-slate-700';
    }
  };

  const filteredItems = items.filter(item => 
    item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.detail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.team_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.deleted_by_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    item.type_label?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const sortedItems = [...filteredItems].sort((a, b) => {
    if (sortBy === "type") {
      return (a.type_label || "").localeCompare(b.type_label || "");
    }
    if (sortBy === "name") {
      return (a.name || "").localeCompare(b.name || "");
    }
    // default date descending
    return new Date(b.deleted_at || 0) - new Date(a.deleted_at || 0);
  });

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Recycle className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            Recycle Bin Terintegrasi
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-300 mt-1">
            Lihat, urutkan, dan pulihkan akun atau data yang telah dihapus (Soft Delete) dari seluruh modul sistem.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleCleanupExpired}
            disabled={loading}
            title="Hapus permanen item yang telah berada di Recycle Bin lebih dari 30 hari"
            className="flex items-center gap-1.5 px-3 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors shadow-sm font-bold text-xs"
          >
            <Clock className="w-3.5 h-3.5" />
            Bersihkan (&gt; 30 Hari)
          </button>

          <button
            onClick={handleEmptyBin}
            disabled={loading || sortedItems.length === 0}
            title="Hapus permanen semua item dalam kategori ini"
            className="flex items-center gap-1.5 px-3 py-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors shadow-sm font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Kosongkan Keranjang
          </button>

          <button
            onClick={fetchItems}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 text-gray-700 dark:text-gray-200 rounded-lg hover:bg-gray-50 dark:hover:bg-slate-700 transition-colors shadow-sm font-medium text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-500' : ''}`} />
            Segarkan
          </button>
        </div>
      </div>

      {/* Retention Policy Banner */}
      <div className="bg-blue-50/70 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800/40 rounded-xl p-3.5 flex items-start gap-3 text-xs text-blue-800 dark:text-blue-300">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold">Kebijakan Pembersihan Otomatis (Retensi 30 Hari):</span> Sistem secara otomatis menghapus permanen item yang berada di dalam Recycle Bin lebih dari 30 hari. Anda juga dapat menghapus item secara permanen kapan saja menggunakan tombol <strong>Hapus Permanen</strong> pada baris tabel atau <strong>Kosongkan Keranjang</strong> di atas.
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden">
        {/* Tabs Filter */}
        <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-700 px-4 bg-gray-50/50 dark:bg-slate-900/30 overflow-x-auto hide-scrollbar">
          <div className="flex gap-1 py-2">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${
                  activeTab === tab.id
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/20"
                    : "text-gray-600 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-slate-800"
                }`}
              >
                {tab.id === "all" && <Layers className="w-3.5 h-3.5" />}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Search Bar & Sort Options */}
        <div className="p-4 border-b border-gray-100 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="relative max-w-md w-full">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Cari nama, tipe, tim, atau penghapus..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 dark:bg-slate-900 dark:border-slate-600 dark:text-white truncate"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 flex items-center gap-1">
              <Filter className="w-3.5 h-3.5" />
              Urutkan:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-1.5 text-xs font-bold border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-gray-700 dark:text-white focus:ring-2 focus:ring-blue-500 cursor-pointer"
            >
              <option value="date">Waktu Dihapus (Terbaru)</option>
              <option value="type">Tipe Kategori</option>
              <option value="name">Nama Item (A-Z)</option>
            </select>
          </div>
        </div>

        {/* Content Table */}
        <div className="p-0">
          {loading ? (
            <div className="flex justify-center items-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : sortedItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <Recycle className="w-12 h-12 mb-4 opacity-40" />
              <p className="text-sm font-medium">Tidak ada item yang terhapus di dalam keranjang.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                <thead className="bg-gray-50 dark:bg-slate-900 text-xs text-gray-500 dark:text-gray-400 font-bold border-b border-gray-100 dark:border-slate-700 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5 whitespace-nowrap cursor-pointer hover:text-blue-600" onClick={() => setSortBy("name")}>
                      <div className="flex items-center gap-1">Nama Item <ArrowUpDown className="w-3 h-3" /></div>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap cursor-pointer hover:text-blue-600" onClick={() => setSortBy("type")}>
                      <div className="flex items-center gap-1">Tipe Kategori <ArrowUpDown className="w-3 h-3" /></div>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Detail / Peran</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Tim</th>
                    <th className="px-6 py-3.5 whitespace-nowrap">Dihapus Oleh</th>
                    <th className="px-6 py-3.5 whitespace-nowrap cursor-pointer hover:text-blue-600" onClick={() => setSortBy("date")}>
                      <div className="flex items-center gap-1">Waktu Dihapus <ArrowUpDown className="w-3 h-3" /></div>
                    </th>
                    <th className="px-6 py-3.5 whitespace-nowrap text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700/50 font-medium">
                  {sortedItems.map((item) => (
                    <tr key={`${item.item_type || activeTab}-${item.id}`} className="hover:bg-gray-50/80 dark:hover:bg-slate-900/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900 dark:text-white">{item.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold border ${getBadgeStyle(item.item_type || activeTab)}`}>
                          {item.type_label || activeTab.toUpperCase()}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-300 capitalize">{item.detail || "-"}</td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                        {item.team_name && item.team_name !== '-' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-200">
                            {item.team_name}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic font-normal">Sistem / Umum</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                        {item.deleted_by_name ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900/40 flex items-center justify-center text-blue-700 dark:text-blue-300 font-bold text-xs shrink-0">
                              {item.deleted_by_name.charAt(0).toUpperCase()}
                            </div>
                            <span className="truncate max-w-[120px]">{item.deleted_by_name}</span>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic">Sistem</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-xs text-gray-500 dark:text-gray-400">
                        {new Date(item.deleted_at).toLocaleString("id-ID", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleRestore(item)}
                            title="Pulihkan data kembali ke modul terkait"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-all shadow-sm"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Pulihkan
                          </button>

                          <button
                            onClick={() => handlePermanentDelete(item)}
                            title="Hapus permanen dari database"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-100 dark:hover:bg-red-900/50 transition-all shadow-sm"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus Permanen
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RecycleBin;
