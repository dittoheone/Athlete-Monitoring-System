import { useState, useRef } from "react";
import { useAuth } from "../context/AuthContexts";
import { useTheme } from "../context/ThemeContext";
import { authAPI, supportAPI } from "../services/api";
import { User, Moon, Sun, Monitor, Camera, CheckCircle, Lock, HelpCircle, Send, AlertCircle, Inbox, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";

export default function SettingsPage() {
  const { user, updateUser } = useAuth();
  const { theme, changeTheme } = useTheme();
  const navigate = useNavigate();
  
  // Profile state
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || "",
    photo_url: user?.photo_url || ""
  });
  const fileInputRef = useRef(null);

  // Password state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [pwdSuccess, setPwdSuccess] = useState("");
  const [pwdError, setPwdError] = useState("");

  // Support Ticket state
  const [ticketTopic, setTicketTopic] = useState("Kendala Teknis");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketSuccess, setTicketSuccess] = useState("");
  const [ticketError, setTicketError] = useState("");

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

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    setSuccess(false);
    try {
      const response = await authAPI.updateProfile(formData);
      if (updateUser) {
        updateUser(response.data.user);
      } else {
        const currentUser = JSON.parse(localStorage.getItem("user"));
        const updated = { ...currentUser, ...response.data.user };
        localStorage.setItem("user", JSON.stringify(updated));
        window.location.reload();
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (error) {
      console.error(error);
      alert("Gagal memperbarui profil.");
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError("");
    setPwdSuccess("");

    if (newPassword.length < 6) {
      return setPwdError("Kata sandi baru minimal 6 karakter.");
    }
    if (newPassword !== confirmPassword) {
      return setPwdError("Konfirmasi kata sandi tidak cocok.");
    }

    setPwdLoading(true);
    try {
      await authAPI.changePassword(newPassword);
      setPwdSuccess("Kata sandi Anda berhasil diperbarui!");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => setPwdSuccess(""), 4000);
    } catch (err) {
      setPwdError(err.response?.data?.error || "Gagal mengubah kata sandi.");
    } finally {
      setPwdLoading(false);
    }
  };

  const handleSubmitTicket = async (e) => {
    e.preventDefault();
    if (!ticketMessage.trim()) return;

    setTicketError("");
    setTicketSuccess("");
    setTicketLoading(true);

    try {
      await supportAPI.createTicket({
        ticket_type: ticketTopic,
        email: user?.email || "user@system.local",
        name: user?.name || "Pengguna",
        details: { message: ticketMessage }
      });
      setTicketSuccess("Tiket bantuan berhasil dikirim ke Administrator!");
      setTicketMessage("");
      setTimeout(() => setTicketSuccess(""), 4000);
    } catch (err) {
      setTicketError("Gagal mengirim tiket bantuan. Silakan coba lagi.");
    } finally {
      setTicketLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-fade-in font-sans dark:text-gray-200">
      <div className="flex items-center justify-between border-b border-gray-100 dark:border-slate-700 pb-5">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Pengaturan & Preferensi</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-300">Kelola informasi profil, tampilan antarmuka, keamanan akun, dan bantuan.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        {/* Profile Settings */}
        <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 transition-all">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-500" />
            Detail Profil
          </h2>
          
          <form onSubmit={handleSaveProfile} className="space-y-6">
            <div className="flex items-center gap-6">
              <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-blue-50 dark:border-slate-700 bg-gray-100 dark:bg-slate-900 flex items-center justify-center">
                  {formData.photo_url ? (
                    <img src={formData.photo_url} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-10 h-10 text-gray-400" />
                  )}
                </div>
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-6 h-6 text-white mb-1" />
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
              </div>
              <div className="text-sm text-gray-500 dark:text-gray-300">
                <p className="font-bold text-gray-900 dark:text-white">Foto Profil</p>
                <p className="mt-0.5">Klik avatar untuk mengunggah gambar baru. Maksimal 2MB.</p>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2">Nama Lengkap</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all font-medium"
                required
              />
            </div>
            
            <div>
              <label className="block text-sm font-bold text-gray-700 dark:text-gray-200 mb-2">Alamat Email</label>
              <input
                type="email"
                value={user?.email || ""}
                className="w-full px-4 py-2 text-sm border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-900/50 text-gray-500 dark:text-gray-400 cursor-not-allowed font-medium"
                disabled
              />
              <p className="text-xs text-gray-400 mt-1">Email adalah identitas unik akun dan tidak dapat diubah.</p>
            </div>
            
            <div className="pt-4 border-t border-gray-100 dark:border-slate-700 flex items-center gap-3">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm shadow-sm transition-all disabled:opacity-50"
              >
                {loading ? "Menyimpan..." : "Simpan Perubahan"}
                {success && <CheckCircle className="w-4 h-4 text-green-300" />}
              </button>
              {success && <span className="text-xs font-bold text-green-600 dark:text-green-400 animate-fade-in">Profil berhasil diperbarui!</span>}
            </div>
          </form>
        </div>

        {/* Appearance Settings */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
              <Monitor className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
              Tampilan & Tema
            </h2>
            
            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">Pilih tema antarmuka visual yang paling nyaman untuk mata Anda saat memantau data atlet.</p>
            
            <div className="space-y-4">
              <button
                onClick={() => changeTheme('light')}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-all font-bold text-sm ${
                  theme === 'light' 
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 shadow-sm' 
                    : 'border-gray-200 dark:border-slate-700 hover:border-blue-200 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Sun className={`w-5 h-5 ${theme === 'light' ? 'text-blue-500' : 'text-gray-400'}`} />
                <span>Mode Terang (Light)</span>
              </button>
              
              <button
                onClick={() => changeTheme('dark')}
                className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border-2 transition-all font-bold text-sm ${
                  theme === 'dark' 
                    ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 shadow-sm' 
                    : 'border-gray-200 dark:border-slate-700 hover:border-indigo-200 text-gray-700 dark:text-gray-300'
                }`}
              >
                <Moon className={`w-5 h-5 ${theme === 'dark' ? 'text-indigo-500 dark:text-indigo-400' : 'text-gray-400'}`} />
                <span>Mode Gelap (Dark)</span>
              </button>
            </div>
          </div>

          <div className="mt-8 p-4 bg-gray-50 dark:bg-slate-900/50 rounded-xl border border-gray-100 dark:border-slate-700 text-xs text-gray-500 dark:text-gray-400">
            💡 <span className="font-semibold text-gray-700 dark:text-gray-200">Tips UI:</span> Mode gelap sangat disarankan untuk penggunaan di ruangan redup agar mengurangi kelelahan mata.
          </div>
        </div>

        {/* Security / Password Change Section */}
        <div className="md:col-span-1 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-6 flex items-center gap-2">
            <Lock className="w-5 h-5 text-amber-500" />
            Keamanan Akun
          </h2>

          <form onSubmit={handleChangePassword} className="space-y-4">
            {pwdError && (
              <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-600 dark:text-red-300 flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{pwdError}</span>
              </div>
            )}

            {pwdSuccess && (
              <div className="p-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg text-xs text-green-600 dark:text-green-300 flex items-center gap-2 font-medium">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Kata Sandi Baru</label>
              <input
                type="password"
                placeholder="Minimal 6 karakter"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Konfirmasi Kata Sandi</label>
              <input
                type="password"
                placeholder="Ulangi kata sandi baru"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={pwdLoading}
              className="w-full mt-2 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-bold text-sm shadow-sm transition-all disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {pwdLoading ? "Memproses..." : "Ganti Kata Sandi"}
            </button>
          </form>
        </div>

        {/* Support & Request Ticket Section OR Admin Management Card */}
        {user?.role === "admin" ? (
          <div className="md:col-span-2 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl shadow-xl border border-indigo-800/60 p-8 flex flex-col justify-between relative overflow-hidden">
            <div className="absolute top-0 right-0 -mt-8 -mr-8 w-40 h-40 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none"></div>
            <div>
              <div className="flex items-center justify-between mb-4 relative z-10">
                <h2 className="text-xl font-bold flex items-center gap-2.5 text-white">
                  <ShieldCheck className="w-6 h-6 text-emerald-400" />
                  Otoritas Pengelolaan Dukungan & Tiket
                </h2>
                <span className="text-xs font-black bg-emerald-500/20 text-emerald-300 px-3.5 py-1.5 rounded-full border border-emerald-500/30 tracking-wider uppercase">
                  Admin System Level
                </span>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed mb-6 relative z-10 font-normal">
                Sebagai Administrator Sistem, Anda berwenang menyelesaikan tiket bantuan yang dikirimkan oleh Pelatih dan Tim Medis (seperti permintaan reset kata sandi, kendala teknis, atau pembuatan akun baru). Anda tidak perlu mengajukan tiket bantuan untuk diri sendiri.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-white/10 relative z-10">
              <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
                <Inbox className="w-4 h-4 text-indigo-400" />
                <span>Kelola tiket masuk di halaman Inbox Dukungan</span>
              </div>
              <button
                type="button"
                onClick={() => navigate("/dashboard/support")}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs shadow-lg hover:shadow-emerald-500/25 transition-all flex items-center justify-center gap-2 shrink-0"
              >
                <Inbox className="w-4 h-4" />
                Buka Inbox Dukungan →
              </button>
            </div>
          </div>
        ) : (
          <div className="md:col-span-2 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-emerald-500" />
                Pusat Bantuan & Kirim Tiket Dukungan
              </h2>
              <span className="text-xs font-bold bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                Direct Admin Support
              </span>
            </div>

            <p className="text-sm text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
              Butuh bantuan teknis, ingin mengajukan perubahan peran/akses tim, atau menemukan kendala sistem? Kirim tiket bantuan langsung ke tim Administrator di sini.
            </p>

            <form onSubmit={handleSubmitTicket} className="space-y-4">
              {ticketError && (
                <div className="p-3 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-600 dark:text-red-300 flex items-center gap-2 font-medium">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{ticketError}</span>
                </div>
              )}

              {ticketSuccess && (
                <div className="p-3 bg-green-50 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-lg text-xs text-green-600 dark:text-green-300 flex items-center gap-2 font-medium">
                  <CheckCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{ticketSuccess}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Topik Bantuan</label>
                  <select
                    value={ticketTopic}
                    onChange={(e) => setTicketTopic(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Kendala Teknis">Kendala Teknis / Bug</option>
                    <option value="Perubahan Akses / Tim">Perubahan Hak Akses / Penugasan Tim</option>
                    <option value="Reset Kata Sandi">Permintaan Reset Kata Sandi Khusus</option>
                    <option value="Saran & Fitur Baru">Saran & Permintaan Fitur Baru</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Pengirim</label>
                  <input
                    type="text"
                    value={`${user?.name || "Pengguna"} (${user?.role || "Staf"})`}
                    disabled
                    className="w-full px-3 py-2 text-sm border border-gray-200 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-900/50 text-gray-500 font-medium cursor-not-allowed truncate"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1.5">Rincian Pesan / Permintaan</label>
                <textarea
                  rows={4}
                  placeholder="Jelaskan kendala atau permintaan Anda secara rinci..."
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 font-medium placeholder-gray-400"
                  required
                ></textarea>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={ticketLoading}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-sm shadow-sm transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  {ticketLoading ? "Mengirim..." : "Kirim Tiket Bantuan"}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}
