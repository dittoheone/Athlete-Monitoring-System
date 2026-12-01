import { useState, useRef } from "react";
import { X, Upload, Download, FileSpreadsheet, CheckCircle2, AlertTriangle, XCircle, ArrowRight, Loader2 } from "lucide-react";
import * as XLSX from "xlsx";
import api from "../../../services/api";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "../../../hooks/useToast";

const parseNumericCell = (val) => {
  if (val === undefined || val === null || String(val).trim() === "") return undefined;
  const num = Number(val);
  return isNaN(num) ? NaN : num;
};

const parseExcelDate = (rawDate) => {
  if (rawDate === undefined || rawDate === null || rawDate === "") return "";
  if (typeof rawDate === "number" && !isNaN(rawDate)) {
    const utcDays = Math.floor(rawDate - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    return !isNaN(d.getTime()) ? d.toISOString().split("T")[0] : "";
  }
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return !isNaN(parsed.getTime()) ? parsed.toISOString().split("T")[0] : "";
};

const BULK_METRIC_GROUPS = {
  "Fisik & BIA": [
    "Kecepatan (Sprint 30m) (Detik)",
    "Kekuatan (1RM Squat) (Kg)",
    "Daya Tahan (VO2 Max) (mL/kg/min)",
    "Kelincahan (Illinois) (Detik)",
    "Keseimbangan (Y-Balance) (Cm)",
    "InBody Score (0-100)",
    "Body Fat % (Opsional)"
  ],
  "Mental & Tidur": [
    "Durasi Tidur (Jam)",
    "Kualitas Tidur (1-10)",
    "Motivasi (1-10)",
    "Fokus (1-10)",
    "Kepercayaan Diri (1-10)",
    "Tingkat Stres (1-10)"
  ],
  "ERP": [
    "RPE (Intensitas Latihan) (1-10)",
    "Nyeri Otot (Soreness) (1-10)"
  ]
};

export default function BulkImportModal({ isOpen, onClose, onSuccess, athletes = [] }) {
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [parsedData, setParsedData] = useState([]);
  const [validationResults, setValidationResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const downloadTemplate = () => {
    const headers = [
      "ID Atlet",
      "Nama Atlet (Referensi)",
      "Tanggal (YYYY-MM-DD)",
      "Berat Badan (Kg)",
      "Catatan",
      "Kecepatan (Sprint 30m) (Detik)",
      "Kekuatan (1RM Squat) (Kg)",
      "Daya Tahan (VO2 Max) (mL/kg/min)",
      "Kelincahan (Illinois) (Detik)",
      "Keseimbangan (Y-Balance) (Cm)",
      "InBody Score (0-100)",
      "Body Fat % (Opsional)",
      "Durasi Tidur (Jam)",
      "Kualitas Tidur (1-10)",
      "Motivasi (1-10)",
      "Fokus (1-10)",
      "Kepercayaan Diri (1-10)",
      "Tingkat Stres (1-10)",
      "RPE (Intensitas Latihan) (1-10)",
      "Nyeri Otot (Soreness) (1-10)"
    ];

    const sampleRows = athletes.slice(0, 3).map((ath) => ({
      "ID Atlet": ath.id,
      "Nama Atlet (Referensi)": ath.name,
      "Tanggal (YYYY-MM-DD)": new Date().toISOString().split("T")[0],
      "Berat Badan (Kg)": 68,
      "Catatan": "Asesmen bulanan rutin",
      "Kecepatan (Sprint 30m) (Detik)": 4.12,
      "Kekuatan (1RM Squat) (Kg)": 115,
      "Daya Tahan (VO2 Max) (mL/kg/min)": 58.5,
      "Kelincahan (Illinois) (Detik)": 15.2,
      "Keseimbangan (Y-Balance) (Cm)": 94.0,
      "InBody Score (0-100)": 82,
      "Body Fat % (Opsional)": 12.5,
      "Durasi Tidur (Jam)": 8,
      "Kualitas Tidur (1-10)": 8,
      "Motivasi (1-10)": 9,
      "Fokus (1-10)": 8,
      "Kepercayaan Diri (1-10)": 8,
      "Tingkat Stres (1-10)": 3,
      "RPE (Intensitas Latihan) (1-10)": 6,
      "Nyeri Otot (Soreness) (1-10)": 2
    }));

    if (sampleRows.length === 0) {
      sampleRows.push({
        "ID Atlet": 1,
        "Nama Atlet (Referensi)": "Contoh Atlet",
        "Tanggal (YYYY-MM-DD)": new Date().toISOString().split("T")[0],
        "Berat Badan (Kg)": 70,
        "Catatan": "Asesmen contoh",
        "Kecepatan (Sprint 30m) (Detik)": 4.15,
        "Kekuatan (1RM Squat) (Kg)": 110,
        "Daya Tahan (VO2 Max) (mL/kg/min)": 55.0,
        "Kelincahan (Illinois) (Detik)": 15.5,
        "Keseimbangan (Y-Balance) (Cm)": 90.0,
        "InBody Score (0-100)": 80,
        "Body Fat % (Opsional)": 13.0,
        "Durasi Tidur (Jam)": 8,
        "Kualitas Tidur (1-10)": 8,
        "Motivasi (1-10)": 8,
        "Fokus (1-10)": 8,
        "Kepercayaan Diri (1-10)": 8,
        "Tingkat Stres (1-10)": 3,
        "RPE (Intensitas Latihan) (1-10)": 5,
        "Nyeri Otot (Soreness) (1-10)": 2
      });
    }

    const ws = XLSX.utils.json_to_sheet(sampleRows, { header: headers });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template Asesmen AMS");
    XLSX.writeFile(wb, "ams_assessment_template.xlsx");
  };

  const handleFileUpload = (e) => {
    const uploadedFile = e.target.files[0];
    if (!uploadedFile) return;

    setFile(uploadedFile);
    setLoading(true);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const bstr = evt.target.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsName = wb.SheetNames[0];
        const ws = wb.Sheets[wsName];
        const data = XLSX.utils.sheet_to_json(ws);

        setParsedData(data);
        validateRows(data);
      } catch (err) {
        console.error("Error reading file:", err);
        addToast("Gagal membaca file Excel/CSV. Pastikan format sesuai.", "error");
      } finally {
        setLoading(false);
      }
    };
    reader.readAsBinaryString(uploadedFile);
  };

  const validateRows = (rows) => {
    const results = rows.map((row, index) => {
      const athleteId = row["ID Atlet"] || row["id_atlet"] || row["id"];
      const rawDate = row["Tanggal (YYYY-MM-DD)"] || row["tanggal"] || row["date"];
      const date = parseExcelDate(rawDate);
      const name = row["Nama Atlet (Referensi)"] || row["nama"] || `Atlet ID ${athleteId}`;

      const errors = [];
      const warnings = [];

      if (!athleteId) errors.push("ID Atlet kosong");
      if (!date) errors.push("Tanggal kosong atau tidak valid");

      const readMetric = (metricName) => {
        if (metricName.includes("VO2 Max") && row[metricName] === undefined) {
          return parseNumericCell(row["Daya Tahan (VO₂ Max) (mL/kg/min)"]);
        }
        return parseNumericCell(row[metricName]);
      };

      let filledMetrics = 0;
      Object.values(BULK_METRIC_GROUPS).flat().forEach((metricName) => {
        const val = readMetric(metricName);
        if (val === undefined) return;
        if (isNaN(val)) {
          errors.push(`Nilai '${metricName}' tidak valid`);
          return;
        }
        filledMetrics++;
        const lower = metricName.toLowerCase();
        if ((lower.includes("inbody") || lower.includes("fat") || lower.includes("%")) && (val < 0 || val > 100)) {
          errors.push(`${metricName} harus 0-100 (${val})`);
        }
        if (lower.includes("(1-10)") && (val < 1 || val > 10)) {
          errors.push(`${metricName} harus 1-10 (${val})`);
        }
      });

      if (filledMetrics === 0) {
        errors.push("Minimal satu nilai metrik harus diisi");
      }

      const vo2 = readMetric("Daya Tahan (VO2 Max) (mL/kg/min)");
      if (vo2 !== undefined && !isNaN(vo2) && (vo2 > 85 || vo2 < 20)) warnings.push(`VO2 Max ekstrim (${vo2})`);

      const sprint = readMetric("Kecepatan (Sprint 30m) (Detik)");
      if (sprint !== undefined && !isNaN(sprint) && (sprint < 3.0 || sprint > 10.0)) warnings.push(`Sprint ekstrim (${sprint}s)`);

      let status = "valid";
      if (errors.length > 0) status = "error";
      else if (warnings.length > 0) status = "warning";

      return {
        rowNumber: index + 1,
        athleteId,
        name,
        date,
        status,
        errors,
        warnings,
        rawData: row
      };
    });

    setValidationResults(results);
  };

  const handleImport = async () => {
    const validRows = validationResults.filter((r) => r.status !== "error");
    if (validRows.length === 0) {
      addToast("Tidak ada baris yang valid untuk diimpor", "error");
      return;
    }

    try {
      setImporting(true);

      const payload = validRows.map((r) => {
        const row = r.rawData;
        const metrics = {};

        Object.entries(BULK_METRIC_GROUPS).forEach(([catName, fieldList]) => {
          const catObj = {};
          fieldList.forEach((metricName) => {
            const rawVal = metricName.includes("VO2 Max") && row[metricName] === undefined
              ? row["Daya Tahan (VO₂ Max) (mL/kg/min)"]
              : row[metricName];
            const parsed = parseNumericCell(rawVal);
            if (parsed !== undefined && !isNaN(parsed)) {
              catObj[metricName] = parsed;
            }
          });
          if (Object.keys(catObj).length > 0) {
            metrics[catName] = catObj;
          }
        });

        const parsedWeight = parseNumericCell(row["Berat Badan (Kg)"]);

        return {
          athleteId: parseInt(r.athleteId, 10),
          date: r.date,
          weight: parsedWeight !== undefined && !isNaN(parsedWeight) ? parsedWeight : null,
          notes: row["Catatan"] || "Impor Massal Excel/CSV",
          metrics
        };
      });

      const res = await api.post("/assessments/bulk-import", { assessments: payload });

      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      queryClient.invalidateQueries({ queryKey: ["athlete"] });
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
      queryClient.invalidateQueries({ queryKey: ["medisAthletes"] });
      queryClient.invalidateQueries({ queryKey: ["teamOverview"] });
      queryClient.invalidateQueries({ queryKey: ["teamAlerts"] });
      queryClient.invalidateQueries({ queryKey: ["physical"] });
      queryClient.invalidateQueries({ queryKey: ["performance"] });
      queryClient.invalidateQueries({ queryKey: ["recommendations"] });

      addToast(`Berhasil mengimpor ${res.data.summary.successCount + res.data.summary.updatedCount} asesmen!`, "success");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error("Import error:", err);
      addToast(err.response?.data?.error || "Gagal melakukan impor massal", "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 w-screen h-screen z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-4xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] border border-gray-100 dark:border-slate-700">
        {/* Header */}
        <div className="p-6 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-white/10 text-white">
              <FileSpreadsheet className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-black">Impor Massal Asesmen (Excel / CSV)</h2>
              <p className="text-xs text-blue-100">Unggah file spreadsheet untuk mencatat asesmen kebugaran seluruh skuad sekaligus</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Step 1: Template Download */}
          <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Download className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
              <div>
                <h4 className="text-xs font-black text-gray-900 dark:text-white">Langkah 1: Unduh Template Excel Standar</h4>
                <p className="text-xs text-gray-600 dark:text-gray-300">Gunakan template resmi ini agar kolom sesuai dengan struktur sistem AMS.</p>
              </div>
            </div>
            <button
              onClick={downloadTemplate}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-black text-xs rounded-xl shadow-sm transition-colors flex items-center gap-2 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Template .xlsx</span>
            </button>
          </div>

          {/* Step 2: Drag & Drop Zone */}
          <div>
            <h4 className="text-xs font-black text-gray-900 dark:text-white mb-2">Langkah 2: Unggah File Spreadsheet</h4>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-300 dark:border-slate-600 hover:border-indigo-500 dark:hover:border-indigo-400 rounded-2xl p-8 text-center cursor-pointer transition-all bg-gray-50/50 dark:bg-slate-900/50 hover:bg-indigo-50/20"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileUpload}
                className="hidden"
              />
              <Upload className="w-10 h-10 text-indigo-500 mx-auto mb-3 opacity-80" />
              <p className="text-sm font-bold text-gray-700 dark:text-gray-200">
                {file ? file.name : "Klik atau seret file Excel (.xlsx) atau CSV ke sini"}
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Maksimal ukuran file: 10MB • Mendukung format .xlsx dan .csv
              </p>
            </div>
          </div>

          {/* Step 3: Live Preview Table */}
          {validationResults.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-black text-gray-900 dark:text-white flex items-center gap-2">
                  <span>Pratinjau Data Asesmen</span>
                  <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-slate-700 text-[10px] font-bold">
                    {validationResults.length} Baris
                  </span>
                </h4>
                <div className="flex gap-3 text-xs font-bold">
                  <span className="text-emerald-600 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {validationResults.filter(r => r.status === 'valid').length} Valid
                  </span>
                  <span className="text-amber-500 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    {validationResults.filter(r => r.status === 'warning').length} Peringatan
                  </span>
                  <span className="text-red-500 flex items-center gap-1">
                    <XCircle className="w-3.5 h-3.5" />
                    {validationResults.filter(r => r.status === 'error').length} Error
                  </span>
                </div>
              </div>

              <div className="max-h-64 overflow-y-auto border border-gray-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs text-gray-600 dark:text-gray-300">
                  <thead className="bg-gray-50 dark:bg-slate-900 text-gray-500 dark:text-gray-400 font-bold border-b border-gray-200 dark:border-slate-700 sticky top-0">
                    <tr>
                      <th className="px-4 py-2.5">Baris</th>
                      <th className="px-4 py-2.5">ID Atlet</th>
                      <th className="px-4 py-2.5">Nama Atlet</th>
                      <th className="px-4 py-2.5">Tanggal</th>
                      <th className="px-4 py-2.5">Status Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-slate-700/60">
                    {validationResults.map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-gray-50 dark:hover:bg-slate-700/50">
                        <td className="px-4 py-2.5 font-bold">#{row.rowNumber}</td>
                        <td className="px-4 py-2.5 font-bold text-indigo-600 dark:text-indigo-400">{row.athleteId || "-"}</td>
                        <td className="px-4 py-2.5 font-medium">{row.name}</td>
                        <td className="px-4 py-2.5">{row.date || "-"}</td>
                        <td className="px-4 py-2.5">
                          {row.status === "valid" && (
                            <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                            </span>
                          )}
                          {row.status === "warning" && (
                            <span className="inline-flex items-center gap-1 text-amber-500 font-bold" title={row.warnings.join(", ")}>
                              <AlertTriangle className="w-3.5 h-3.5" /> Peringatan: {row.warnings[0]}
                            </span>
                          )}
                          {row.status === "error" && (
                            <span className="inline-flex items-center gap-1 text-red-500 font-bold" title={row.errors.join(", ")}>
                              <XCircle className="w-3.5 h-3.5" /> Error: {row.errors[0]}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-gray-50 dark:bg-slate-900 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-800 dark:text-gray-200 font-bold text-xs rounded-xl transition-colors"
          >
            Batal
          </button>
          <button
            onClick={handleImport}
            disabled={importing || validationResults.filter(r => r.status !== "error").length === 0}
            className="px-6 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-black text-xs rounded-xl shadow-md shadow-blue-500/20 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
          >
            {importing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memproses Impor...</span>
              </>
            ) : (
              <>
                <span>Simpan Impor Massal ({validationResults.filter(r => r.status !== "error").length} Baris)</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
