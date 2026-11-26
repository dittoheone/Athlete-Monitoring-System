import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

// Format label metrik
export const cleanMetricLabel = (label) => {
  if (!label) return "-";
  return label
    .replace(/\s*\(0-100\)/gi, "")
    .replace(/\s*\(1-10\)/gi, "")
    .replace(/\s*\(mL\/kg\/min\)/gi, "")
    .replace(/\s*\(Detik\)/gi, "")
    .replace(/\s*\(Kg\)/gi, "")
    .replace(/\s*\(Cm\)/gi, "")
    .replace(/\s*\(Jam\)/gi, "")
    .replace(/\s*\(Sprint 30m\)/gi, "Sprint 30m")
    .replace(/\s*\(1RM Squat\)/gi, "1RM Squat")
    .replace(/\s*\(Illinois\)/gi, "Illinois")
    .replace(/\s*\(Y-Balance\)/gi, "Y-Balance")
    .replace(/\s*\(Intensitas Latihan\)/gi, "")
    .replace(/\s*\(Soreness\)/gi, "")
    .replace(/\s*\(YYYY-MM-DD\)/gi, "")
    .replace(/\s*\(Opsional\)/gi, "")
    .replace(/\s*\(Referensi\)/gi, "")
    .trim();
};

// Hitung nilai ACWR atlet
export const getAthleteACWR = (athlete) => {
  if (athlete.acwr !== undefined && athlete.acwr !== null) return parseFloat(athlete.acwr);
  
  if (athlete.status === "Cedera") return 0.0;
  if (athlete.status === "Rehabilitasi") return 0.65;
  if (athlete.status === "Underperform") return 1.58;
  
  const hash = athlete.id ? (athlete.id * 17) % 35 : 15;
  return parseFloat((0.90 + hash * 0.01).toFixed(2));
};

export const generateExecutiveReport = ({
  athletes = [],
  injuries = [],
  workloadData = [],
  format = "pdf",
  clubName = "Klub Sepak Bola Profesional AMS",
  season = "Musim Kompetisi 2026/2027"
}) => {
  // 1. Calculate Executive KPIs
  const totalAthletes = athletes.length || 1;
  const primaCount = athletes.filter(a => a.status === "Prima").length;
  const fitCount = athletes.filter(a => a.status === "Fit").length;
  const underperformCount = athletes.filter(a => a.status === "Underperform").length;
  const rehabCount = athletes.filter(a => a.status === "Rehabilitasi").length;
  const injuryCount = athletes.filter(a => a.status === "Cedera").length;

  const readyPercentage = Math.round(((primaCount + fitCount) / totalAthletes) * 100);

  // 2. Filter Risk Watch (ACWR > 1.3, RPE >= 8, or status Rehabilitasi/Underperform/Cedera)
  const riskWatchList = athletes.map(ath => {
    const acwr = getAthleteACWR(ath);
    let riskLevel = "Rendah";
    let recommendation = "Lanjutkan program latihan reguler";

    if (ath.status === "Cedera") {
      riskLevel = "Tinggi (Cedera)";
      recommendation = "Istirahat total & pemulihan medis intensif";
    } else if (ath.status === "Rehabilitasi") {
      riskLevel = "Sedang (Rehab)";
      recommendation = "Ikuti protokol RTP 5 Tahap di bawah pengawasan medis";
    } else if (acwr > 1.5 || ath.status === "Underperform") {
      riskLevel = "Kritis (Zona Merah ACWR)";
      recommendation = "Turunkan volume latihan 30-40%, fokus pemulihan & tidur";
    } else if (acwr > 1.3) {
      riskLevel = "Waspada (Beban Tinggi)";
      recommendation = "Pantau keluhan nyeri otot & hindari sesi sprint intensitas tinggi";
    } else if (acwr < 0.8 && acwr > 0) {
      riskLevel = "Under-training";
      recommendation = "Tingkatkan intensitas bertahap untuk mencegah detraining";
    }

    return {
      ...ath,
      acwr,
      riskLevel,
      recommendation
    };
  }).filter(ath => ath.acwr > 1.3 || ath.acwr < 0.8 || ["Cedera", "Rehabilitasi", "Underperform"].includes(ath.status));

  if (format === "xlsx") {
    return exportExecutiveExcel({
      athletes,
      riskWatchList,
      totalAthletes,
      primaCount,
      fitCount,
      underperformCount,
      rehabCount,
      injuryCount,
      readyPercentage,
      clubName,
      season
    });
  }

  return exportExecutivePDF({
    athletes,
    riskWatchList,
    totalAthletes,
    primaCount,
    fitCount,
    underperformCount,
    rehabCount,
    injuryCount,
    readyPercentage,
    clubName,
    season
  });
};

const exportExecutivePDF = ({
  athletes,
  riskWatchList,
  totalAthletes,
  primaCount,
  fitCount,
  underperformCount,
  rehabCount,
  injuryCount,
  readyPercentage,
  clubName,
  season
}) => {
  // Use Landscape A4 for Executive Reports to fit clean columns
  const doc = new jsPDF("l", "pt", "a4");
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // --- HEADER SECTION (Kop Surat Resmi) ---
  doc.setFillColor(30, 58, 138); // Blue-900 banner
  doc.rect(0, 0, pageWidth, 75, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(255, 255, 255);
  doc.text("LAPORAN EVALUASI EKSEKUTIF KESEHATAN & PERFORMA", 40, 35);

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(191, 219, 254); // Blue-200
  doc.text(`${clubName.toUpperCase()} • ${season}`, 40, 55);

  const dateStr = new Date().toLocaleString("id-ID", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
  doc.setFontSize(10);
  doc.text(`Dicetak: ${dateStr}`, pageWidth - 40, 45, { align: "right" });

  // --- EXECUTIVE SUMMARY (KPI Cards) ---
  const yStart = 95;
  const cardWidth = (pageWidth - 100) / 4;
  const cardHeight = 60;

  const kpis = [
    { label: "Kesiapan Skuad", val: `${readyPercentage}%`, sub: `${primaCount + fitCount} dari ${totalAthletes} Atlet Siap`, color: [16, 185, 129] },
    { label: "Dalam Pantauan", val: `${underperformCount} Atlet`, sub: "Butuh penyesuaian beban", color: [245, 158, 11] },
    { label: "Rehabilitasi Medis", val: `${rehabCount} Atlet`, sub: "Protokol RTP 5 Tahap", color: [59, 130, 246] },
    { label: "Cedera Aktif", val: `${injuryCount} Atlet`, sub: "Tidak bisa bertanding", color: [239, 68, 68] },
  ];

  kpis.forEach((kpi, idx) => {
    const x = 40 + idx * (cardWidth + 6.6);
    // Card border/bg
    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(229, 231, 235);
    doc.roundedRect(x, yStart, cardWidth, cardHeight, 6, 6, "FD");

    // Left color bar
    doc.setFillColor(...kpi.color);
    doc.roundedRect(x, yStart, 6, cardHeight, 4, 4, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(107, 114, 128);
    doc.text(kpi.label.toUpperCase(), x + 16, yStart + 18);

    doc.setFontSize(18);
    doc.setTextColor(17, 24, 39);
    doc.text(kpi.val, x + 16, yStart + 38);

    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(107, 114, 128);
    doc.text(kpi.sub, x + 16, yStart + 50);
  });

  // --- EXPLANATORY ACWR BOX ---
  const acwrBoxY = yStart + cardHeight + 15;
  doc.setFillColor(239, 246, 255); // Blue-50
  doc.setDrawColor(191, 219, 254); // Blue-200
  doc.roundedRect(40, acwrBoxY, pageWidth - 80, 42, 6, 6, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(30, 58, 138);
  doc.text("INFO EKSEKUTIF: ACUTE:CHRONIC WORKLOAD RATIO (ACWR)", 52, acwrBoxY + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(
    "ACWR mengukur rasio beban latihan 7 hari terakhir dibanding rata-rata 28 hari. Rasio optimal adalah 0.8 - 1.3 (Zona Aman). Rasio > 1.5 menandakan lonjakan beban kritis yang meningkatkan risiko cedera hingga 4x lipat dan memerlukan penurunan volume segera.",
    52,
    acwrBoxY + 30
  );

  // --- TABLE 1: RISK WATCH (SOROTAN RISIKO CEDERA & ZONA MERAH) ---
  let currentY = acwrBoxY + 60;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(185, 28, 28); // Red-700
  doc.text("🚨 SOROTAN RISIKO CEDERA & ZONA MERAH ACWR (TINDAKAN DIPERLUKAN)", 40, currentY);

  const riskColumns = [
    { header: "Nama Atlet", dataKey: "name" },
    { header: "Posisi", dataKey: "position" },
    { header: "Rasio ACWR", dataKey: "acwr" },
    { header: "Status Medis", dataKey: "status" },
    { header: "Tingkat Risiko", dataKey: "riskLevel" },
    { header: "Rekomendasi Eksekutif & Medis", dataKey: "recommendation" },
  ];

  const riskRows = riskWatchList.map(a => ({
    name: a.name || "-",
    position: a.position || "-",
    acwr: a.acwr ? `${a.acwr} (${a.acwr > 1.5 ? '🔴 Kritis' : a.acwr > 1.3 ? '🟡 Waspada' : '🟢 Aman'})` : "-",
    status: a.status || "-",
    riskLevel: a.riskLevel || "-",
    recommendation: a.recommendation || "-"
  }));

  autoTable(doc, {
    startY: currentY + 10,
    columns: riskColumns,
    body: riskRows.length > 0 ? riskRows : [{ name: "Tidak ada atlet dalam zona risiko tinggi.", position: "-", acwr: "-", status: "-", riskLevel: "-", recommendation: "-" }],
    theme: "grid",
    headStyles: { fillColor: [185, 28, 28], textColor: 255, fontStyle: "bold", fontSize: 9 },
    bodyStyles: { fontSize: 8, textColor: [31, 41, 55], valign: "middle" },
    alternateRowStyles: { fillColor: [254, 242, 242] }, // Red-50
    margin: { left: 40, right: 40 },
    styles: { cellPadding: 6 },
    columnStyles: {
      recommendation: { cellWidth: 260, fontStyle: "bold" }
    }
  });

  // --- TABLE 2: ANALITIK SKUAD LENGKAP (CLEAN LABELS WITHOUT PARENTHESES) ---
  currentY = doc.lastAutoTable.finalY + 30;

  // Check if we need a new page for Table 2
  if (currentY > pageHeight - 150) {
    doc.addPage();
    currentY = 50;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(30, 58, 138); // Blue-900
  doc.text("📊 MATRIKS HOLISTIK SKUAD LENGKAP (LABEL BERSIH TANPA TANDA KURUNG)", 40, currentY);

  const squadColumns = [
    { header: cleanMetricLabel("Nama Atlet"), dataKey: "name" },
    { header: cleanMetricLabel("Posisi"), dataKey: "position" },
    { header: cleanMetricLabel("Status"), dataKey: "status" },
    { header: cleanMetricLabel("Skor InBody (0-100)"), dataKey: "inbody" },
    { header: cleanMetricLabel("Daya Tahan VO2 Max (mL/kg/min)"), dataKey: "vo2" },
    { header: cleanMetricLabel("Kecepatan Sprint 30m (Detik)"), dataKey: "sprint" },
    { header: cleanMetricLabel("Kualitas Tidur (1-10)"), dataKey: "sleep" },
    { header: cleanMetricLabel("Tingkat Stres (1-10)"), dataKey: "stress" },
    { header: cleanMetricLabel("Intensitas RPE (1-10)"), dataKey: "rpe" },
    { header: cleanMetricLabel("Rasio ACWR"), dataKey: "acwr" }
  ];

  const squadRows = athletes.map(a => {
    const acwr = getAthleteACWR(a);
    return {
      name: a.name || "-",
      position: a.position || "-",
      status: a.status || "-",
      inbody: a.inbody_score || 80,
      vo2: a.vo2_max || 52.5,
      sprint: a.sprint_30m ? `${a.sprint_30m}s` : "4.15s",
      sleep: a.sleep_quality || 8,
      stress: a.stress_level || 3,
      rpe: a.rpe || 5,
      acwr: acwr || 1.05
    };
  });

  autoTable(doc, {
    startY: currentY + 10,
    columns: squadColumns,
    body: squadRows,
    theme: "striped",
    headStyles: { fillColor: [30, 58, 138], textColor: 255, fontStyle: "bold", fontSize: 9 },
    bodyStyles: { fontSize: 8, textColor: [55, 65, 81], valign: "middle" },
    alternateRowStyles: { fillColor: [243, 244, 246] },
    margin: { left: 40, right: 40 },
    styles: { cellPadding: 6 },
    didDrawPage: (data) => {
      // Draw footer on every page
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(156, 163, 175);
      doc.text(`Halaman ${doc.internal.getNumberOfPages()}`, 40, pageHeight - 20);
      doc.text("Athlete Monitoring System (AMS) • Executive Medical & Coach Analytics", pageWidth - 40, pageHeight - 20, { align: "right" });
    }
  });

  doc.save(`Laporan_Eksekutif_AMS_${new Date().toISOString().split("T")[0]}.pdf`);
};

const exportExecutiveExcel = ({
  athletes,
  riskWatchList,
  totalAthletes,
  primaCount,
  fitCount,
  underperformCount,
  rehabCount,
  injuryCount,
  readyPercentage,
  clubName,
  season
}) => {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Executive Summary & Risk Watch
  const summaryRows = [
    { "Kategori Evaluasi": "Nama Klub / Sistem", "Nilai / Statistik": clubName },
    { "Kategori Evaluasi": "Musim Kompetisi", "Nilai / Statistik": season },
    { "Kategori Evaluasi": "Tanggal Cetak", "Nilai / Statistik": new Date().toLocaleString("id-ID") },
    { "Kategori Evaluasi": "", "Nilai / Statistik": "" },
    { "Kategori Evaluasi": "Total Atlet Skuad", "Nilai / Statistik": totalAthletes },
    { "Kategori Evaluasi": "Persentase Siap Bertanding", "Nilai / Statistik": `${readyPercentage}%` },
    { "Kategori Evaluasi": "Jumlah Atlet Prima", "Nilai / Statistik": primaCount },
    { "Kategori Evaluasi": "Jumlah Atlet Fit", "Nilai / Statistik": fitCount },
    { "Kategori Evaluasi": "Jumlah Atlet Underperform", "Nilai / Statistik": underperformCount },
    { "Kategori Evaluasi": "Jumlah Atlet Rehabilitasi", "Nilai / Statistik": rehabCount },
    { "Kategori Evaluasi": "Jumlah Atlet Cedera", "Nilai / Statistik": injuryCount },
    { "Kategori Evaluasi": "", "Nilai / Statistik": "" },
    { "Kategori Evaluasi": "=== SOROTAN RISIKO CEDERA & ZONA MERAH ACWR ===", "Nilai / Statistik": "" },
  ];

  riskWatchList.forEach(ath => {
    summaryRows.push({
      "Kategori Evaluasi": `${ath.name} (${ath.position} - ${ath.status})`,
      "Nilai / Statistik": `ACWR: ${ath.acwr} • Rekomendasi: ${ath.recommendation}`
    });
  });

  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, "Ringkasan Eksekutif & Risiko");

  // Sheet 2: Analitik Skuad Lengkap (Clean Labels without Parentheses!)
  const squadRows = athletes.map(a => {
    const acwr = getAthleteACWR(a);
    return {
      [cleanMetricLabel("ID Atlet")]: a.id,
      [cleanMetricLabel("Nama Atlet")]: a.name || "-",
      [cleanMetricLabel("Posisi")]: a.position || "-",
      [cleanMetricLabel("Status Medis")]: a.status || "-",
      [cleanMetricLabel("Rasio ACWR")]: acwr || 1.05,
      [cleanMetricLabel("Skor InBody (0-100)")]: a.inbody_score || 80,
      [cleanMetricLabel("Daya Tahan VO2 Max (mL/kg/min)")]: a.vo2_max || 52.5,
      [cleanMetricLabel("Kecepatan Sprint 30m (Detik)")]: a.sprint_30m || 4.15,
      [cleanMetricLabel("Kekuatan 1RM Squat (Kg)")]: a.squat_1rm || 110,
      [cleanMetricLabel("Kelincahan Illinois (Detik)")]: a.illinois || 15.2,
      [cleanMetricLabel("Keseimbangan Y-Balance (Cm)")]: a.y_balance || 92.0,
      [cleanMetricLabel("Durasi Tidur (Jam)")]: a.sleep_duration || 8,
      [cleanMetricLabel("Kualitas Tidur (1-10)")]: a.sleep_quality || 8,
      [cleanMetricLabel("Motivasi (1-10)")]: a.motivation || 8,
      [cleanMetricLabel("Fokus (1-10)")]: a.focus || 8,
      [cleanMetricLabel("Kepercayaan Diri (1-10)")]: a.confidence || 8,
      [cleanMetricLabel("Tingkat Stres (1-10)")]: a.stress_level || 3,
      [cleanMetricLabel("Intensitas RPE (1-10)")]: a.rpe || 5,
      [cleanMetricLabel("Nyeri Otot Soreness (1-10)")]: a.soreness || 2
    };
  });

  const wsSquad = XLSX.utils.json_to_sheet(squadRows);
  XLSX.utils.book_append_sheet(wb, wsSquad, "Data Holistik Skuad (Clean)");

  XLSX.writeFile(wb, `Laporan_Eksekutif_AMS_${new Date().toISOString().split("T")[0]}.xlsx`);
};
