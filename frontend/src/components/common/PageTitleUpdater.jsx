import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContexts";

export default function PageTitleUpdater() {
  const location = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    const path = location.pathname;
    const role = user?.role;
    let pageName = "Dashboard";

    if (path.includes("/login")) pageName = "Login";
    else if (path.includes("/change-password")) pageName = "Ubah Kata Sandi";
    else if (path.includes("/athletes/") && path.split("/").filter(Boolean).length > 2) pageName = "Profil Atlet";
    else if (path.includes("/athletes")) pageName = "Manajemen Atlet";
    else if (path.includes("/matches/") && path.split("/").filter(Boolean).length > 2) pageName = "Detail Pertandingan";
    else if (path.includes("/matches")) pageName = "Statistik Pertandingan";
    else if (path.includes("/injuries")) pageName = "Manajemen Cedera";
    else if (path.includes("/performance")) pageName = "Performa Tim";
    else if (path.includes("/exercises")) pageName = "Perpustakaan Latihan";
    else if (path.includes("/training")) {
      if (role === "medis" || path.includes("/medis/")) pageName = "Jadwal & Penugasan Latihan";
      else pageName = "Program Latihan";
    }
    else if (path.includes("/support")) pageName = "Inbox Dukungan";
    else if (path.includes("/teams")) pageName = "Manajemen Tim";
    else if (path.includes("/users")) pageName = "Manajemen Pengguna";
    else if (path.includes("/logs")) pageName = "Log Aktivitas";
    else if (path.includes("/recycle-bin")) pageName = "Recycle Bin";
    else if (path.includes("/preferences")) pageName = "Pengaturan Preferensi";
    else if (path.includes("/settings")) {
      if (role === "medis" || path.includes("/medis/")) pageName = "Pengaturan SPK";
      else pageName = "Pengaturan Sistem";
    }
    else if (path.includes("/recommendations")) {
      if (role === "pelatih" || path.includes("/coach/")) pageName = "Rekomendasi Skuad";
      else pageName = "Rekomendasi Tambahan";
    }
    else if (path.includes("/dashboard")) pageName = "Dashboard";

    document.title = `${pageName} | Athmon`;
  }, [location.pathname, user?.role]);

  return null;
}
