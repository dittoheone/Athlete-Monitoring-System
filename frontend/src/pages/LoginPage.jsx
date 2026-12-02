import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContexts";
import { authAPI, supportAPI } from "../services/api";
import { Activity, KeyRound, Eye, EyeOff, ShieldAlert, CheckCircle, AlertCircle, ArrowLeft, ArrowRight, Lock } from "lucide-react";

export default function LoginPage() {
  const { login, loginWithSession } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Modal States
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  
  // Support Form State
  const [supportName, setSupportName] = useState("");
  const [supportEmail, setSupportEmail] = useState("");
  const [supportDetails, setSupportDetails] = useState("");
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSuccess, setSupportSuccess] = useState("");
  const [supportError, setSupportError] = useState("");

  // Emergency Admin Reset Form State (2-step streamlined flow)
  const [emergencyStep, setEmergencyStep] = useState(1);
  const [emergencyEmail, setEmergencyEmail] = useState("");
  const [recoveryKey, setRecoveryKey] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [verifiedAdminName, setVerifiedAdminName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showRecoveryKey, setShowRecoveryKey] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [emergencyLoading, setEmergencyLoading] = useState(false);
  const [emergencySuccess, setEmergencySuccess] = useState("");
  const [emergencyError, setEmergencyError] = useState("");

  const openEmergencyModal = (prefillEmail = "") => {
    setEmergencyStep(1);
    setEmergencyError("");
    setEmergencySuccess("");
    setEmergencyEmail(prefillEmail || email || "");
    setRecoveryKey("");
    setResetToken("");
    setVerifiedAdminName("");
    setNewPassword("");
    setConfirmPassword("");
    setShowEmergencyModal(true);
  };

  const handleSupportSubmit = async (e, type) => {
    e.preventDefault();
    setSupportLoading(true);
    setSupportError("");
    setSupportSuccess("");

    try {
      await supportAPI.createTicket({
        ticket_type: type,
        email: supportEmail,
        name: supportName,
        details: { message: supportDetails }
      });
      
      setSupportSuccess("Permintaan berhasil dikirim. Administrator akan segera memprosesnya.");
      setTimeout(() => {
        setShowForgotModal(false);
        setShowContactModal(false);
        setSupportSuccess("");
        setSupportName("");
        setSupportEmail("");
        setSupportDetails("");
      }, 3000);
    } catch (err) {
      setSupportError("Terjadi kesalahan sistem. Silahkan coba lagi.");
    } finally {
      setSupportLoading(false);
    }
  };

  const handleVerifyRecoveryKey = async (e) => {
    e.preventDefault();
    setEmergencyError("");
    setEmergencySuccess("");
    setEmergencyLoading(true);

    try {
      const res = await authAPI.verifyRecoveryKey({
        email: emergencyEmail,
        recoveryKey,
      });

      setResetToken(res.data.resetToken);
      setVerifiedAdminName(res.data.adminName || "Administrator");
      setEmergencyStep(2); // Straight to changing password!
    } catch (err) {
      setEmergencyError(err.response?.data?.error || "Master Recovery Key atau email tidak valid.");
    } finally {
      setEmergencyLoading(false);
    }
  };

  const handleEmergencyReset = async (e) => {
    e.preventDefault();
    setEmergencyError("");
    setEmergencySuccess("");

    if (newPassword.length < 6) {
      setEmergencyError("Kata sandi baru minimal harus 6 karakter.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setEmergencyError("Konfirmasi kata sandi tidak cocok.");
      return;
    }

    setEmergencyLoading(true);
    try {
      const res = await authAPI.emergencyReset({
        email: emergencyEmail,
        recoveryKey,
        newPassword,
        resetToken,
      });

      setEmergencySuccess("Kata sandi berhasil diperbarui! Mengalihkan ke Dashboard...");
      
      // Instantly log in without requiring re-login
      if (res.data.token && res.data.user) {
        loginWithSession(res.data.token, res.data.user);
      }

      setTimeout(() => {
        setShowEmergencyModal(false);
        navigate("/dashboard");
      }, 1200);
    } catch (err) {
      setEmergencyError(err.response?.data?.error || "Gagal memperbarui kata sandi. Periksa data Anda.");
    } finally {
      setEmergencyLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const result = await login(email, password);

    if (!result.success) {
      setError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-indigo-900 to-slate-900 font-sans relative flex flex-col overflow-hidden">
      
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-[128px] opacity-50 animate-blob"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-[128px] opacity-50 animate-blob animation-delay-2000"></div>
      </div>
      
      <div className="flex-1 flex flex-col justify-center items-center relative z-10 w-full max-w-md mx-auto p-4 py-8">
        
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-6">
          <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md shadow-lg border border-white/20 mb-5 relative group cursor-default">
            <div className="absolute inset-0 bg-blue-400 rounded-2xl blur opacity-20 group-hover:opacity-40 transition-opacity duration-500"></div>
            <Activity className="w-10 h-10 text-white relative z-10" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">Athlete Monitor</h1>
          <p className="text-sm text-blue-200 mt-2 font-medium">Sistem Pemantauan Atlet Profesional</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-[2rem] shadow-2xl w-full p-6 md:p-8 border border-white/20 relative overflow-hidden">
          
          <div className="text-center mb-6">
            <h2 className="text-2xl font-bold text-gray-900 tracking-tight">Selamat Datang</h2>
            <p className="text-sm text-gray-500 mt-2">Silahkan masuk menggunakan kredensial Anda</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-100 text-red-600 px-4 py-3 rounded-xl text-sm mb-6 text-center font-medium flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-red-500 mr-2"></span>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Alamat Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm placeholder:text-gray-400"
                placeholder="Masukkan email Anda"
                required
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-semibold text-gray-700">
                  Kata Sandi
                </label>
                <button type="button" onClick={() => setShowForgotModal(true)} className="text-xs text-blue-600 hover:text-blue-700 font-semibold transition-colors">Lupa sandi?</button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all shadow-sm placeholder:text-gray-400"
                placeholder="Masukkan kata sandi"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3.5 rounded-xl transition-all text-sm mt-4 disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 active:scale-[0.98]"
            >
              {loading ? "Memproses..." : "Masuk ke Dashboard"}
            </button>
          </form>

          <div className="mt-6 text-center border-t border-gray-100 pt-5 space-y-2">
            <p className="text-sm text-gray-500 font-medium">
              Belum memiliki akun? <button type="button" onClick={() => setShowContactModal(true)} className="text-blue-600 hover:text-blue-700 hover:underline font-bold transition-colors">Hubungi Administrator</button>
            </p>
            <p className="text-xs text-gray-400">
              Akun Admin Terkunci?{" "}
              <button
                type="button"
                onClick={() => openEmergencyModal()}
                className="text-amber-600 hover:text-amber-700 font-bold hover:underline inline-flex items-center gap-1 transition-colors"
              >
                <KeyRound className="w-3 h-3" />
                Pemulihan Darurat (Master Key)
              </button>
            </p>
          </div>
        </div>
        
        {/* Footer info */}
        <p className="text-xs text-blue-200/50 mt-6 font-medium">
          &copy; {new Date().getFullYear()} Tim Ilmu Keolahragaan
        </p>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Lupa Kata Sandi</h3>
            <p className="text-sm text-gray-500 mb-4">Masukkan email dan nama Anda. Admin akan mereset kata sandi Anda.</p>
            
            {supportSuccess && <div className="bg-green-50 text-green-700 p-3 rounded-xl text-sm mb-4">{supportSuccess}</div>}
            {supportError && <div className="bg-red-50 text-red-700 p-3 rounded-xl text-sm mb-4">{supportError}</div>}

            <form onSubmit={(e) => handleSupportSubmit(e, 'password_reset')} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Lengkap</label>
                <input required type="text" value={supportName} onChange={e => setSupportName(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Email Terdaftar</label>
                <input required type="email" value={supportEmail} onChange={e => setSupportEmail(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div className="flex space-x-2 pt-2">
                <button type="button" onClick={() => setShowForgotModal(false)} className="flex-1 py-2 bg-gray-100 text-gray-700 font-bold rounded-xl text-sm">Batal</button>
                <button type="submit" disabled={supportLoading} className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-xl text-sm">{supportLoading ? 'Mengirim...' : 'Kirim Tiket'}</button>
              </div>
            </form>

            <div className="mt-4 pt-3 border-t border-gray-100 text-center">
              <p className="text-xs text-gray-500">
                Akun Administrator terkunci?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotModal(false);
                    openEmergencyModal(supportEmail);
                  }}
                  className="text-amber-600 hover:text-amber-700 font-bold hover:underline inline-flex items-center gap-1"
                >
                  <KeyRound className="w-3 h-3" />
                  Gunakan Master Recovery Key
                </button>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Contact Admin Modal */}
      {showContactModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Permintaan Akun Baru</h3>
            <p className="text-sm text-gray-500 mb-4">Silahkan isi data diri Anda untuk meminta pembuatan akun ke Administrator.</p>
            
            {supportSuccess && <div className="bg-green-50 text-green-700 p-3 rounded-xl text-sm mb-4">{supportSuccess}</div>}
            {supportError && <div className="bg-red-50 text-red-700 p-3 rounded-xl text-sm mb-4">{supportError}</div>}

            <form onSubmit={(e) => handleSupportSubmit(e, 'account_creation')} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Nama Lengkap</label>
                <input required type="text" value={supportName} onChange={e => setSupportName(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Alamat Email</label>
                <input required type="email" value={supportEmail} onChange={e => setSupportEmail(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Detail Permintaan (Peran, Nama Tim, dll)</label>
                <textarea required rows="3" value={supportDetails} onChange={e => setSupportDetails(e.target.value)} className="w-full px-3 py-2 border rounded-lg text-sm" placeholder="Contoh: Saya adalah pelatih baru untuk Tim Garuda..."></textarea>
              </div>
              <div className="flex space-x-2 pt-2">
                <button type="button" onClick={() => setShowContactModal(false)} className="flex-1 py-2 bg-gray-100 text-gray-700 font-bold rounded-xl text-sm">Batal</button>
                <button type="submit" disabled={supportLoading} className="flex-1 py-2 bg-blue-600 text-white font-bold rounded-xl text-sm">{supportLoading ? 'Mengirim...' : 'Kirim Permintaan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Emergency Admin Reset Modal (Direct 2-Step Flow) */}
      {showEmergencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-gray-100 animate-in zoom-in-95 duration-200">
            
            {/* Modal Header */}
            <div className="flex items-center gap-2.5 mb-4">
              <div className={`p-2.5 rounded-xl border ${emergencyStep === 1 ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-blue-50 text-blue-600 border-blue-200'}`}>
                {emergencyStep === 1 ? <ShieldAlert className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-gray-900">
                    {emergencyStep === 1 ? "Pemulihan Darurat Admin" : "Ganti Kata Sandi Baru"}
                  </h3>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600">
                    Langkah {emergencyStep} dari 2
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {emergencyStep === 1 
                    ? "Verifikasi Master Recovery Key server" 
                    : `Atur sandi baru untuk ${verifiedAdminName || "Administrator"}`}
                </p>
              </div>
            </div>

            {emergencySuccess && (
              <div className="bg-green-50 border border-green-200 text-green-700 p-3 rounded-xl text-xs mb-4 flex items-center gap-2 font-medium">
                <CheckCircle className="w-4 h-4 shrink-0 text-green-600" />
                <span>{emergencySuccess}</span>
              </div>
            )}
            {emergencyError && (
              <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-xs mb-4 flex items-center gap-2 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{emergencyError}</span>
              </div>
            )}

            {/* Step 1: Input Master Recovery Key & Email */}
            {emergencyStep === 1 && (
              <form onSubmit={handleVerifyRecoveryKey} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Email Administrator</label>
                  <input
                    required
                    type="email"
                    value={emergencyEmail}
                    onChange={(e) => setEmergencyEmail(e.target.value)}
                    placeholder="Masukkan alamat email akun administrator"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none placeholder:text-gray-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Master Recovery Key</label>
                  <div className="relative">
                    <input
                      required
                      type={showRecoveryKey ? "text" : "password"}
                      value={recoveryKey}
                      onChange={(e) => setRecoveryKey(e.target.value)}
                      placeholder="Masukkan Master Recovery Key server"
                      className="w-full px-3.5 py-2.5 pr-10 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none font-mono placeholder:font-sans placeholder:text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRecoveryKey(!showRecoveryKey)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showRecoveryKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1">Kunci pemulihan darurat sistem yang tersimpan pada konfigurasi server (.env).</p>
                </div>

                <div className="flex space-x-2 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowEmergencyModal(false);
                      setEmergencyError("");
                      setEmergencySuccess("");
                    }}
                    className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={emergencyLoading}
                    className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-sm transition-colors shadow-lg shadow-amber-600/30 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                  >
                    {emergencyLoading ? "Memverifikasi..." : (
                      <>
                        <span>Verifikasi Kunci</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: Straight to Changing Password & Instant Login */}
            {emergencyStep === 2 && (
              <form onSubmit={handleEmergencyReset} className="space-y-3.5">
                <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-900">
                  <p className="font-semibold">Kunci Pemulihan Berhasil Diverifikasi</p>
                  <p className="text-amber-700 mt-0.5">
                    Silakan tentukan kata sandi baru untuk akun administrator <strong>{emergencyEmail}</strong>. Setelah disimpan, Anda akan langsung dialihkan ke dashboard.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Kata Sandi Baru</label>
                  <input
                    required
                    type={showNewPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder:text-gray-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Konfirmasi Kata Sandi</label>
                  <input
                    required
                    type={showNewPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Ulangi kata sandi baru"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none placeholder:text-gray-400"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-1.5 text-xs text-gray-500 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showNewPassword}
                      onChange={(e) => setShowNewPassword(e.target.checked)}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Tampilkan kata sandi</span>
                  </label>
                </div>

                <div className="flex space-x-2 pt-3">
                  <button
                    type="button"
                    disabled={emergencyLoading}
                    onClick={() => {
                      setEmergencyStep(1);
                      setEmergencyError("");
                    }}
                    className="py-2.5 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl text-sm transition-colors inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kembali</span>
                  </button>
                  <button
                    type="submit"
                    disabled={emergencyLoading}
                    className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-colors shadow-lg shadow-blue-600/30 disabled:opacity-50"
                  >
                    {emergencyLoading ? "Menyimpan..." : "Simpan & Masuk ke Dashboard"}
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

    </div>
  );
}
