import { useState, useEffect } from "react";
import { assessmentAPI } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useQuery } from "@tanstack/react-query";
import SideDrawer from "../../../components/common/SideDrawer";

export default function AssessmentForm({ isOpen, onClose, athleteId, athleteName }) {
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState("Fisik & BIA");
  const [assessmentDate, setAssessmentDate] = useState(() => new Date().toISOString().split("T")[0]);
  const { addToast } = useToast();

  const [formData, setFormData] = useState({});

  useEffect(() => {
    if (isOpen) {
      setAssessmentDate(new Date().toISOString().split("T")[0]);
      setFormData({});
    }
  }, [isOpen, athleteId]);

  const { data: metricsStructure } = useQuery({
    queryKey: ['metricsStructure'],
    queryFn: () => assessmentAPI.getMetricStructure().then(res => res.data)
  });

  if (!isOpen) return null;

  const handleChange = (cat, field, value) => {
    setFormData(prev => ({
      ...prev,
      [cat]: {
        ...(prev[cat] || {}),
        [field]: value
      }
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!athleteId) return addToast("Terjadi kesalahan sistem: ID atlet tidak valid", "error");
    if (!assessmentDate) return addToast("Tanggal periode asesmen wajib diisi", "error");

    const metricsToSave = {};
    
    // Process only the active category
    if (metricsStructure && metricsStructure[category]) {
      metricsToSave[category] = {};
      metricsStructure[category].forEach(metric => {
        const val = formData[category]?.[metric];
        if (val !== undefined && val !== "") {
          metricsToSave[category][metric] = parseFloat(val);
        }
      });
    }

    if (Object.keys(metricsToSave[category] || {}).length === 0) {
      return addToast("Harap isi setidaknya satu nilai assessment", "error");
    }

    setLoading(true);
    try {
      await assessmentAPI.create({
        athleteId,
        date: assessmentDate,
        metrics: metricsToSave,
      });

      addToast("Assessment berhasil disimpan", "success");
      setFormData({});
      onClose();
    } catch (err) {
      console.error(err);
      addToast(err.response?.data?.error || "Gagal menyimpan assessment", "error");
    } finally {
      setLoading(false);
    }
  };

  const currentMetrics = metricsStructure ? metricsStructure[category] || [] : [];

  return (
    <SideDrawer 
      isOpen={isOpen} 
      onClose={onClose} 
      title={`Input Assessment: ${athleteName}`}
    >
      <div className="flex flex-col h-full">
        {/* Form Body */}
        <div className="flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2 uppercase tracking-wider">
                Tanggal Asesmen
              </label>
              <input
                type="date"
                value={assessmentDate}
                onChange={(e) => setAssessmentDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
                className="w-full px-4 py-3 border border-gray-200 dark:border-slate-600 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-800 dark:text-gray-200 bg-white dark:bg-slate-800 shadow-sm transition-all"
                required
              />
              <p className="text-[11px] text-gray-400 mt-1">Kapan tes/asesmen ini dilaksanakan</p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 dark:text-gray-200 mb-2 uppercase tracking-wider">
                Kategori Assessment
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 border border-gray-200 dark:border-slate-600 rounded-xl text-sm font-medium focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-800 dark:text-gray-200 bg-white dark:bg-slate-800 shadow-sm transition-all"
              >
                {metricsStructure && Object.keys(metricsStructure).map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <p className="text-[11px] text-gray-400 mt-1">Pilih kategori parameter pengukuran</p>
            </div>
          </div>

          <form id="assessment-form" onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {currentMetrics.map((field) => (
                  <div key={field}>
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-200 mb-1">{field}</label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData[category]?.[field] || ""}
                      onChange={(e) => handleChange(category, field, e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 dark:border-slate-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow dark:bg-slate-900 dark:text-white truncate"
                      placeholder={field.includes('Detik') ? 'detik' : field.includes('Kg') ? 'kg' : field.includes('Cm') ? 'cm' : field.includes('Score') ? '0-100' : field.includes('%') ? '%' : field.includes('Jam') ? 'jam' : '1-10'}
                    />
                  </div>
                ))}
              </div>
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-gray-100 dark:border-slate-700 flex justify-end space-x-3">
          <button 
            onClick={onClose}
            type="button"
            className="px-5 py-2 text-sm font-bold text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-slate-700 rounded-lg hover:bg-gray-200 dark:bg-slate-600 transition-colors"
          >
            Batal
          </button>
          <button 
            type="submit"
            form="assessment-form"
            disabled={loading}
            className="px-5 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors shadow-sm disabled:opacity-50"
          >
            {loading ? "Menyimpan..." : "Simpan Assessment"}
          </button>
        </div>
      </div>
    </SideDrawer>
  );
}
