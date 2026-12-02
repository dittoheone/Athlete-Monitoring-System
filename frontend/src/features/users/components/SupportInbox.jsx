import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supportAPI } from "../../../services/api";
import { 
  Inbox, 
  CheckCircle, 
  UserPlus, 
  KeyRound, 
  Clock,
  AlertCircle,
  Eye,
  X,
  Search,
  FileText,
  Calendar,
  User,
  Mail,
  ShieldCheck,
  ArrowRight
} from "lucide-react";
import LoadingSkeleton from "../../../components/common/LoadingSkeleton";

export default function SupportInbox({ onProcessAccountRequest }) {
  const navigate = useNavigate();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [processingId, setProcessingId] = useState(null);
  const [tempPassword, setTempPassword] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [resolvedSearch, setResolvedSearch] = useState("");

  useEffect(() => {
    fetchTickets();
  }, []);

  const fetchTickets = async () => {
    try {
      const res = await supportAPI.getAll();
      setTickets(res.data);
    } catch (err) {
      setError("Gagal memuat tiket dukungan");
    } finally {
      setLoading(false);
    }
  };

  const handleResolvePassword = async (ticket) => {
    setProcessingId(ticket.id);
    setTempPassword(null);
    try {
      const res = await supportAPI.resolve(ticket.id, 'reset_password');
      setTempPassword({ id: ticket.id, password: res.data.tempPassword });
      fetchTickets();
    } catch (err) {
      alert("Gagal mereset kata sandi. Pastikan email terdaftar.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDirectResolve = async (ticket) => {
    if (!window.confirm(`Tandai tiket #${ticket.id} (${ticket.name}) sebagai selesai?`)) return;
    setProcessingId(ticket.id);
    try {
      await supportAPI.resolve(ticket.id, 'resolved');
      fetchTickets();
    } catch (err) {
      alert("Gagal memperbarui status tiket.");
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) return <LoadingSkeleton />;
  if (error) return <div className="p-4 text-red-500 dark:text-red-400 bg-red-50 dark:bg-red-900/30 rounded-xl">{error}</div>;

  const pendingTickets = tickets.filter(t => t.status === 'pending');
  const resolvedTickets = tickets.filter(t => t.status === 'resolved');

  const filteredResolvedTickets = resolvedTickets.filter(t => {
    if (!resolvedSearch.trim()) return true;
    const query = resolvedSearch.toLowerCase();
    const msg = (t.details?.message || (typeof t.details === 'string' ? t.details : '')).toLowerCase();
    return (
      t.name?.toLowerCase().includes(query) ||
      t.email?.toLowerCase().includes(query) ||
      t.ticket_type?.toLowerCase().includes(query) ||
      msg.includes(query)
    );
  });

  return (
    <div className="space-y-6">
      
      {/* Pending Tickets */}
      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center">
          <AlertCircle className="w-5 h-5 mr-2 text-orange-500" />
          Menunggu Tindakan ({pendingTickets.length})
        </h3>
        {pendingTickets.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-gray-100 dark:border-slate-700 text-center shadow-sm">
            <Inbox className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 dark:text-gray-200">Tidak ada tiket baru</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pendingTickets.map(ticket => (
              <div key={ticket.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-gray-200 dark:border-slate-600 flex flex-col">
                <div className="flex justify-between items-start mb-3">
                  <div className={`text-xs font-bold px-2 py-1 rounded-full ${ticket.ticket_type === 'password_reset' ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400' : 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400'}`}>
                    {ticket.ticket_type === 'password_reset' ? 'Lupa Sandi' : ticket.ticket_type === 'account_creation' ? 'Buat Akun' : ticket.ticket_type}
                  </div>
                  <span className="text-xs text-gray-400 flex items-center">
                    <Clock className="w-3 h-3 mr-1" />
                    {new Date(ticket.created_at).toLocaleDateString('id-ID')}
                  </span>
                </div>
                
                <h4 className="font-bold text-gray-900 dark:text-white">{ticket.name}</h4>
                <p className="text-sm text-gray-600 dark:text-gray-200 mb-2">{ticket.email}</p>
                {ticket.details?.message && (
                  <p className="text-sm text-gray-500 dark:text-gray-200 bg-gray-50 dark:bg-slate-900 p-2.5 rounded-lg mb-4 italic flex-1 border border-gray-100 dark:border-slate-800">
                    "{ticket.details.message}"
                  </p>
                )}
                
                <div className="mt-auto pt-4 border-t border-gray-100 dark:border-slate-700">
                  {tempPassword?.id === ticket.id ? (
                    <div className="bg-green-50 dark:bg-green-900/30 p-3 rounded-xl border border-green-200">
                      <p className="text-xs text-green-700 dark:text-green-400 mb-1 font-bold">Kata Sandi Sementara:</p>
                      <code className="text-lg font-mono font-bold text-green-900 block text-center bg-white dark:bg-slate-800 py-2 rounded-lg border border-green-300">
                        {tempPassword.password}
                      </code>
                      <p className="text-xs text-gray-500 dark:text-gray-200 mt-2 text-center">Salin dan berikan kepada pengguna</p>
                    </div>
                  ) : ticket.ticket_type === 'password_reset' ? (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => navigate('/dashboard/users', { 
                          state: { 
                            action: 'edit_user', 
                            email: ticket.email, 
                            name: ticket.name, 
                            ticketId: ticket.id 
                          } 
                        })}
                        className="flex-1 flex items-center justify-center py-2.5 px-3 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl transition-all text-xs sm:text-sm shadow-sm active:scale-95"
                      >
                        <KeyRound className="w-4 h-4 mr-1.5 shrink-0" />
                        <span>Ubah Password / Edit Akun</span>
                      </button>
                      <button 
                        onClick={() => handleResolvePassword(ticket)}
                        disabled={processingId === ticket.id}
                        title="Otomatis Buat Password Sementara"
                        className="p-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-200 rounded-xl transition-colors shrink-0"
                      >
                        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </button>
                    </div>
                  ) : ticket.ticket_type === 'account_creation' ? (
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => navigate('/dashboard/users', { 
                          state: { 
                            action: 'create_account', 
                            prefillData: { 
                              name: ticket.name, 
                              email: ticket.email, 
                              details: ticket.details?.message 
                            }, 
                            ticketId: ticket.id 
                          } 
                        })}
                        className="flex-1 flex items-center justify-center py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-all text-xs sm:text-sm shadow-sm active:scale-95"
                      >
                        <UserPlus className="w-4 h-4 mr-1.5 shrink-0" />
                        <span>Buat Akun Baru</span>
                      </button>
                      <button 
                        onClick={() => handleDirectResolve(ticket)}
                        disabled={processingId === ticket.id}
                        title="Tandai Selesai Langsung"
                        className="p-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-200 rounded-xl transition-colors shrink-0"
                      >
                        <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400" />
                      </button>
                    </div>
                  ) : (
                    <button 
                      onClick={() => handleDirectResolve(ticket)}
                      disabled={processingId === ticket.id}
                      className="w-full flex items-center justify-center py-2.5 px-3 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl transition-all text-xs sm:text-sm shadow-sm active:scale-95"
                    >
                      <CheckCircle className="w-4 h-4 mr-2 shrink-0" />
                      <span>{processingId === ticket.id ? 'Memproses...' : 'Tandai Selesai'}</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Resolved Tickets (History) */}
      <div className="mt-8 pt-8 border-t border-gray-200 dark:border-slate-600">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center">
              <CheckCircle className="w-5 h-5 mr-2 text-green-500 dark:text-green-400" />
              Riwayat Terselesaikan ({resolvedTickets.length})
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Klik pada baris atau tombol detail untuk melihat kronologi keluhan dan tindakan solusi.
            </p>
          </div>

          {resolvedTickets.length > 0 && (
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Cari pesan, nama, atau email..."
                value={resolvedSearch}
                onChange={(e) => setResolvedSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500"
              />
            </div>
          )}
        </div>

        {resolvedTickets.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-gray-100 dark:border-slate-700 text-center shadow-sm">
            <CheckCircle className="w-10 h-10 text-gray-300 dark:text-gray-600 mx-auto mb-2 opacity-50" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Belum ada riwayat tiket yang diselesaikan</p>
          </div>
        ) : filteredResolvedTickets.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-gray-100 dark:border-slate-700 text-center shadow-sm">
            <Search className="w-8 h-8 text-gray-300 dark:text-gray-600 mx-auto mb-2 opacity-50" />
            <p className="text-sm text-gray-500 dark:text-gray-400">Tidak ada tiket yang cocok dengan pencarian "{resolvedSearch}"</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-600 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-slate-900 text-gray-600 dark:text-gray-300 text-xs font-bold uppercase tracking-wider border-b border-gray-100 dark:border-slate-700">
                  <tr>
                    <th className="p-4">Kategori Tiket</th>
                    <th className="p-4">Pemohon</th>
                    <th className="p-4">Isi Pesan / Kendala</th>
                    <th className="p-4">Tindakan Admin</th>
                    <th className="p-4">Tanggal Selesai</th>
                    <th className="p-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700/60 font-medium">
                  {filteredResolvedTickets.map(ticket => {
                    const messageText = ticket.details?.message || (typeof ticket.details === 'string' ? ticket.details : '-');
                    const actionLabel = ticket.details?.resolved_action_label || 
                      (ticket.ticket_type === 'password_reset' ? 'Password Direset' : ticket.ticket_type === 'account_creation' ? 'Akun Diproses' : 'Selesai');

                    return (
                      <tr 
                        key={ticket.id} 
                        onClick={() => setSelectedTicket(ticket)}
                        className="hover:bg-blue-50/40 dark:hover:bg-slate-700/40 cursor-pointer transition-colors"
                      >
                        <td className="p-4 whitespace-nowrap">
                          <div className="flex flex-col gap-1 items-start">
                            <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              ticket.ticket_type === 'password_reset' 
                                ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800' 
                                : ticket.ticket_type === 'account_creation'
                                ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800'
                                : 'bg-emerald-50 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                            }`}>
                              {ticket.ticket_type === 'password_reset' ? 'Reset Sandi' : ticket.ticket_type === 'account_creation' ? 'Buat Akun' : ticket.ticket_type}
                            </span>
                            <span className="text-[10px] text-gray-400 font-mono">#TICK-{ticket.id}</span>
                          </div>
                        </td>
                        <td className="p-4">
                          <p className="font-bold text-gray-900 dark:text-white">{ticket.name}</p>
                          <p className="text-gray-500 dark:text-gray-400 text-xs">{ticket.email}</p>
                        </td>
                        <td className="p-4 max-w-xs">
                          <p className="text-xs text-gray-700 dark:text-gray-300 italic line-clamp-2 bg-gray-50 dark:bg-slate-900/70 p-2 rounded-lg border border-gray-100 dark:border-slate-700">
                            "{messageText}"
                          </p>
                        </td>
                        <td className="p-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-green-50 dark:bg-green-900/30 text-green-700 dark:text-green-300 text-xs font-bold rounded-lg border border-green-200 dark:border-green-800">
                            <CheckCircle className="w-3 h-3 text-green-600 dark:text-green-400" />
                            {actionLabel}
                          </span>
                        </td>
                        <td className="p-4 text-xs text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          <div>{new Date(ticket.resolved_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
                          <div className="text-[10px] text-gray-400">{new Date(ticket.resolved_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</div>
                        </td>
                        <td className="p-4 text-right whitespace-nowrap">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTicket(ticket);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-lg transition-colors border border-blue-200 dark:border-blue-800 shadow-sm"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Ticket Detail Modal */}
      {selectedTicket && (
        <div 
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setSelectedTicket(null)}
        >
          <div 
            className="bg-white dark:bg-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 dark:border-slate-700 space-y-5 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-slate-700">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-xl">
                  <CheckCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-white text-base">Detail Riwayat Tiket Dukungan</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400">ID: #TICK-{selectedTicket.id} • Status: Selesai</p>
                </div>
              </div>
              <button 
                onClick={() => setSelectedTicket(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Requester Info */}
            <div className="grid grid-cols-2 gap-3 bg-gray-50 dark:bg-slate-900 p-3.5 rounded-2xl border border-gray-100 dark:border-slate-700/60 text-xs">
              <div>
                <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                  <User className="w-3.5 h-3.5 text-blue-500" />
                  Nama Pemohon
                </p>
                <p className="font-bold text-gray-900 dark:text-white">{selectedTicket.name}</p>
              </div>
              <div>
                <p className="text-gray-500 dark:text-gray-400 flex items-center gap-1 mb-0.5">
                  <Mail className="w-3.5 h-3.5 text-purple-500" />
                  Email Terdaftar
                </p>
                <p className="font-bold text-gray-900 dark:text-white truncate">{selectedTicket.email}</p>
              </div>
            </div>

            {/* Timeline & Category */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-gray-50 dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-700/60">
                <p className="text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-indigo-500" />
                  Kategori Tiket
                </p>
                <span className="font-bold text-gray-900 dark:text-white">
                  {selectedTicket.ticket_type === 'password_reset' ? 'Reset Kata Sandi' : selectedTicket.ticket_type === 'account_creation' ? 'Pembuatan Akun Baru' : selectedTicket.ticket_type}
                </span>
              </div>
              <div className="p-3 bg-gray-50 dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-700/60">
                <p className="text-gray-500 dark:text-gray-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  Waktu Diajukan
                </p>
                <span className="font-bold text-gray-900 dark:text-white">
                  {new Date(selectedTicket.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                </span>
              </div>
            </div>

            {/* Reported Message / Issue */}
            <div>
              <p className="text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Isi Pesan / Kendala yang Dilaporkan:
              </p>
              <div className="p-3.5 bg-blue-50/50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-2xl text-xs text-gray-800 dark:text-gray-200 leading-relaxed max-h-40 overflow-y-auto font-mono">
                {selectedTicket.details?.message || (typeof selectedTicket.details === 'string' ? selectedTicket.details : 'Tidak ada pesan tertulis.')}
              </div>
            </div>

            {/* Resolution Summary */}
            <div className="p-3.5 bg-green-50/50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-2xl text-xs space-y-1.5">
              <p className="font-bold text-green-800 dark:text-green-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-green-600 dark:text-green-400" />
                Tindakan Penyelesaian Administrator:
              </p>
              <div className="text-gray-700 dark:text-gray-300 leading-relaxed">
                <div>• <strong>Tindakan:</strong> {selectedTicket.details?.resolved_action_label || (selectedTicket.ticket_type === 'password_reset' ? 'Kata Sandi Direset' : selectedTicket.ticket_type === 'account_creation' ? 'Pembuatan Akun Diproses' : 'Ditandai Selesai')}</div>
                <div>• <strong>Diproses oleh:</strong> {selectedTicket.details?.resolved_by || 'Administrator'}</div>
                <div>• <strong>Waktu Selesai:</strong> {new Date(selectedTicket.resolved_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</div>
                {selectedTicket.details?.resolution_notes && (
                  <div>• <strong>Catatan:</strong> {selectedTicket.details.resolution_notes}</div>
                )}
              </div>
            </div>

            {/* Close Button */}
            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedTicket(null)}
                className="px-5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-gray-800 dark:text-white rounded-xl text-xs font-bold transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
