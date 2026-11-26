const path = require("path");
require("../backend/node_modules/dotenv").config({ path: path.resolve(__dirname, "../backend/.env") });
require("../backend/src/utils/config");
const { pool } = require("../backend/src/database/init");

async function seedACWRWorkloads() {
  console.log("Memulai seeding data workload ACWR yang realistis...");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    
    // Hapus data workload lama agar analisis bersih dan akurat sesuai tanggal hari ini
    await client.query("DELETE FROM workload_records");
    console.log("✓ Data workload lama dibersihkan.");

    // Ambil seluruh atlet aktif
    const athletesRes = await client.query("SELECT id, name, position, status, team_id FROM athletes WHERE deleted_at IS NULL");
    const athletes = athletesRes.rows;
    console.log(`✓ Menemukan ${athletes.length} atlet aktif.`);

    if (athletes.length === 0) {
      console.log("Tidak ada atlet untuk di-seed.");
      await client.query("ROLLBACK");
      process.exit(0);
    }

    const today = new Date();
    const sessionTypes = ["Latihan Fisik", "Taktikal", "Pertandingan", "Pemulihan"];
    let countInserted = 0;

    for (let idx = 0; idx < athletes.length; idx++) {
      const ath = athletes[idx];
      const categoryIndex = idx % 10; // Variasi distribusi kategori risiko

      let targetAcwrCategory = "Optimal";
      if (ath.status === "Cedera" || ath.status === "Rehabilitasi") {
        targetAcwrCategory = "Kurang Latihan";
      } else if (categoryIndex === 0 || categoryIndex === 1) {
        targetAcwrCategory = "Risiko Tinggi Overload"; // 20%
      } else if (categoryIndex === 2 || categoryIndex === 3) {
        targetAcwrCategory = "Peringatan Beban Tinggi"; // 20%
      } else if (categoryIndex === 9) {
        targetAcwrCategory = "Kurang Latihan"; // 10%
      } else {
        targetAcwrCategory = "Optimal"; // 50%
      }

      // Buat data harian selama 28 hari terakhir (termasuk hari ini)
      for (let dayOffset = 27; dayOffset >= 0; dayOffset--) {
        const d = new Date(today);
        d.setDate(d.getDate() - dayOffset);
        const dateStr = d.toISOString().split("T")[0];

        const isAcutePeriod = dayOffset <= 6; // 7 hari terakhir (0 sampai 6 hari lalu)
        let duration = 60;
        let rpe = 6;
        let sessionType = sessionTypes[dayOffset % sessionTypes.length];
        let notes = "Sesi latihan rutin tim";

        if (targetAcwrCategory === "Risiko Tinggi Overload") {
          // Chronic rendah/normal (400 AU), Acute mendadak sangat tinggi (720 AU) -> ACWR ~ 1.65
          if (isAcutePeriod) {
            duration = 90; rpe = 8; sessionType = "Latihan Fisik"; notes = "Intensitas tinggi jelang turnamen";
          } else {
            duration = 60; rpe = 6; sessionType = "Taktikal"; notes = "Latihan taktik moderat";
          }
        } else if (targetAcwrCategory === "Peringatan Beban Tinggi") {
          // Chronic normal (420 AU), Acute meningkat (580 AU) -> ACWR ~ 1.38
          if (isAcutePeriod) {
            duration = 80; rpe = 7; sessionType = "Pertandingan"; notes = "Simulasi pertandingan penuh";
          } else {
            duration = 65; rpe = 6; sessionType = "Latihan Fisik"; notes = "Kondisioning fisik";
          }
        } else if (targetAcwrCategory === "Kurang Latihan") {
          // Chronic normal (480 AU), Acute sangat rendah (240 AU) -> ACWR ~ 0.55
          if (isAcutePeriod) {
            duration = 40; rpe = 5; sessionType = "Pemulihan"; notes = "Sesi pemulihan ringan / rehabilitasi";
          } else {
            duration = 75; rpe = 7; sessionType = "Latihan Fisik"; notes = "Latihan standar sebelum pemulihan";
          }
        } else {
          // Optimal: Chronic ~ 500 AU, Acute ~ 520 AU -> ACWR ~ 1.04
          if (isAcutePeriod) {
            duration = 75; rpe = 7; sessionType = "Taktikal"; notes = "Pemantapan formasi dan fisik";
          } else {
            duration = 70; rpe = 7; sessionType = "Latihan Fisik"; notes = "Program latihan rutin terukur";
          }
        }

        // Tambahkan sedikit variasi acak kecil agar grafik terlihat alami
        const randomVariation = (idx % 3) - 1; 
        const finalRpe = Math.min(10, Math.max(1, rpe + (dayOffset % 2 === 0 ? randomVariation : 0)));
        const finalDuration = Math.max(20, duration + (dayOffset % 3 === 0 ? 5 * randomVariation : 0));
        const workload = finalDuration * finalRpe;

        await client.query(`
          INSERT INTO workload_records (athlete_id, team_id, date, duration_minutes, rpe, workload, session_type, notes)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [ath.id, ath.team_id, dateStr, finalDuration, finalRpe, workload, sessionType, notes]);
        countInserted++;
      }
    }

    await client.query("COMMIT");
    console.log(`✓ Sukses mencatat ${countInserted} rekor workload untuk ${athletes.length} atlet!`);
    console.log("Kategori ACWR telah terdistribusi secara proporsional ke zona Optimal, Peringatan, Overload, dan Kurang Latihan.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Gagal melakukan seeding ACWR:", error);
    process.exit(1);
  } finally {
    client.release();
    process.exit(0);
  }
}

seedACWRWorkloads();
