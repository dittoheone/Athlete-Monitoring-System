import { useState, useEffect } from "react";
import { settingsAPI, assessmentAPI } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle, Loader2, Save } from "lucide-react";

export default function SPKSettings() {
  const [activePosition, setActivePosition] = useState("Striker");
  const [localStandards, setLocalStandards] = useState([]);
  const [localSettings, setLocalSettings] = useState({
    weight_fisik: 40,
    weight_bia: 25,
    weight_mental: 20,
    weight_tidur: 15,
  });
  const [isSavingStandards, setIsSavingStandards] = useState(false);
  const [isSavingWeights, setIsSavingWeights] = useState(false);
  const [saveSuccessStandards, setSaveSuccessStandards] = useState(false);
  const [saveSuccessWeights, setSaveSuccessWeights] = useState(false);
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const POSITIONS = ["Striker", "Midfielder", "Defender", "Goalkeeper"];
  
  const { data: metricsData } = useQuery({
    queryKey: ['metricsStructure'],
    queryFn: () => assessmentAPI.getMetricStructure().then(res => res.data)
  });
  const METRICS = metricsData ? metricsData["Fisik & BIA"] || [] : [];

  const { data: serverSettings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsAPI.getSettings().then(res => res.data)
  });

  const { data: serverStandards } = useQuery({
    queryKey: ['standards'],
    queryFn: () => settingsAPI.getStandards().then(res => res.data)
  });

  // Sync local state when server data loads
  useEffect(() => {
    if (serverSettings) {
      setLocalSettings({
        weight_fisik: Math.round((serverSettings.weight_fisik || 0) * 100),
        weight_bia: Math.round((serverSettings.weight_bia || 0) * 100),
        weight_mental: Math.round((serverSettings.weight_mental || 0) * 100),
        weight_tidur: Math.round((serverSettings.weight_tidur || 0) * 100),
      });
    }
  }, [serverSettings]);

  useEffect(() => {
    if (serverStandards) {
      setLocalStandards(serverStandards);
    }
  }, [serverStandards]);

  const normalizeMetricKey = (name = "") => name.replace(/₂/g, "2").trim().toLowerCase();

  const getStandardValue = (position, metricName) => {
    const norm = normalizeMetricKey(metricName);
    const std = localStandards.find(
      s => s.position === position && normalizeMetricKey(s.metric_name) === norm
    );
    return std ? std.standard_value : "";
  };

  const handleStandardChange = (metricName, value) => {
    const newStandards = [...localStandards];
    const norm = normalizeMetricKey(metricName);
    const index = newStandards.findIndex(
      s => s.position === activePosition && normalizeMetricKey(s.metric_name) === norm
    );
    const numValue = value === "" ? "" : (parseFloat(value) || 0);

    if (index >= 0) {
      newStandards[index] = { ...newStandards[index], standard_value: numValue };
    } else {
      newStandards.push({
        position: activePosition,
        metric_name: metricName,
        standard_value: numValue
      });
    }
    setLocalStandards(newStandards);
  };

  const handleSaveStandards = async () => {
    setIsSavingStandards(true);
    try {
      const promises = localStandards
        .filter(s => s.position === activePosition && s.standard_value !== "" && !isNaN(Number(s.standard_value)))
        .map(s => settingsAPI.updateStandard({
          position: s.position,
          metricName: s.metric_name,
          standardValue: Number(s.standard_value)
        }));
      
      await Promise.all(promises);
      addToast("Standar fisik berhasil disimpan", "success");
      setSaveSuccessStandards(true);
      setTimeout(() => setSaveSuccessStandards(false), 2000);
      queryClient.invalidateQueries({ queryKey: ['standards'] });
      queryClient.invalidateQueries({ queryKey: ['teamOverview'] });
      queryClient.invalidateQueries({ queryKey: ['athletes'] });
      queryClient.invalidateQueries({ queryKey: ['medisAthletes'] });
      queryClient.invalidateQueries({ queryKey: ['physical'] });
      queryClient.invalidateQueries({ queryKey: ['performance'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    } catch (err) {
      console.error(err);
      addToast("Gagal menyimpan standar fisik", "error");
    } finally {
      setIsSavingStandards(false);
    }
  };

  const handleSaveWeights = async () => {
    const total = localSettings.weight_fisik + localSettings.weight_bia + localSettings.weight_mental + localSettings.weight_tidur;
    if (total !== 100) {
      addToast(`Total bobot harus 100% (Saat ini: ${total}%)`, "error");
      return;
    }

    setIsSavingWeights(true);
    try {
      await settingsAPI.updateSettings({
        weightFisik: localSettings.weight_fisik / 100,
        weightBia: localSettings.weight_bia / 100,
        weightMental: localSettings.weight_mental / 100,
        weightTidur: localSettings.weight_tidur / 100,
      });
      addToast("Bobot AHP berhasil disimpan", "success");
      setSaveSuccessWeights(true);
      setTimeout(() => setSaveSuccessWeights(false), 2000);
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      queryClient.invalidateQueries({ queryKey: ['teamOverview'] });
      queryClient.invalidateQueries({ queryKey: ['athletes'] });
      queryClient.invalidateQueries({ queryKey: ['medisAthletes'] });
      queryClient.invalidateQueries({ queryKey: ['recommendations'] });
    } catch (err) {
      console.error(err);
      addToast("Gagal menyimpan bobot AHP", "error");
    } finally {
      setIsSavingWeights(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto font-sans space-y-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Pengaturan SPK (Sistem Pendukung Keputusan)</h1>
        <p className="text-sm text-gray-500 dark:text-gray-200 mt-1">Atur standar minimal dan bobot kriteria untuk perhitungan SPK.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Card: Standar Fisik & BIA */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 flex flex-col">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-6">Standar Fisik & BIA</h3>
          
          <div className="flex space-x-2 mb-6 border-b border-gray-100 dark:border-slate-700 pb-2">
            {POSITIONS.map(pos => (
              <button
                key={pos}
                onClick={() => setActivePosition(pos)}
                className={`px-4 py-2 text-xs font-bold rounded-full transition-colors ${
                  activePosition === pos 
                    ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400" 
                    : "text-gray-500 dark:text-gray-200 hover:bg-gray-50 dark:bg-slate-900 hover:text-gray-900 dark:text-white"
                }`}
              >
                {pos}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600 dark:text-gray-200 mb-6">
              <thead className="bg-gray-50 dark:bg-gray-900/50 dark:bg-slate-900/50 text-xs text-gray-500 dark:text-gray-200 font-semibold border-b border-gray-100 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-3">Kriteria Fisik</th>
                  <th className="px-4 py-3 w-40">Standar Minimal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-slate-700/50">
                {METRICS.map((metric) => (
                  <tr key={metric}>
                    <td className="px-4 py-3">{metric}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        step="0.1"
                        value={getStandardValue(activePosition, metric)}
                        onChange={(e) => handleStandardChange(metric, e.target.value)}
                        className="w-full px-3 py-1.5 border border-gray-200 dark:border-slate-600 rounded text-sm focus:outline-none focus:border-blue-500 transition-colors dark:bg-slate-900 dark:text-white truncate"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button
            onClick={handleSaveStandards}
            disabled={isSavingStandards || saveSuccessStandards}
            className={`w-full py-2.5 flex items-center justify-center space-x-2 text-white text-sm font-bold rounded-lg transition-all duration-300 mt-auto ${saveSuccessStandards ? "bg-green-500 hover:bg-green-600" : "bg-blue-600 hover:bg-blue-700 disabled:opacity-50"}`}
          >
            {isSavingStandards ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> <span>Menyimpan...</span></>
            ) : saveSuccessStandards ? (
              <><CheckCircle className="w-4 h-4" /> <span>Berhasil Disimpan</span></>
            ) : (
              <><Save className="w-4 h-4" /> <span>Simpan Standar</span></>
            )}
          </button>
        </div>

        {/* Right Card: Bobot Kriteria (AHP) */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-6 flex flex-col">
          <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">Bobot Kriteria (AHP)</h3>
          <p className="text-xs text-gray-500 dark:text-gray-200 mb-6">Atur bobot prioritas untuk setiap aspek penilaian.</p>
          
          <div className="space-y-4 flex-1">
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">Fisik (%)</label>
                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localSettings.weight_fisik}
                    onChange={(e) => setLocalSettings({...localSettings, weight_fisik: parseInt(e.target.value) || 0})}
                    className="w-16 px-2 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-slate-700 border border-blue-200 dark:border-slate-600 rounded focus:outline-none focus:border-blue-500 text-right"
                  />
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">%</span>
                </div>
              </div>
              <input
                type="range"
                min="0" max="100"
                value={localSettings.weight_fisik}
                onChange={(e) => setLocalSettings({...localSettings, weight_fisik: parseInt(e.target.value)})}
                className="w-full h-1.5 bg-gray-200 dark:bg-slate-600 rounded-lg cursor-pointer accent-blue-600"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">BIA (%)</label>
                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localSettings.weight_bia}
                    onChange={(e) => setLocalSettings({...localSettings, weight_bia: parseInt(e.target.value) || 0})}
                    className="w-16 px-2 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-slate-700 border border-blue-200 dark:border-slate-600 rounded focus:outline-none focus:border-blue-500 text-right"
                  />
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">%</span>
                </div>
              </div>
              <input
                type="range"
                min="0" max="100"
                value={localSettings.weight_bia}
                onChange={(e) => setLocalSettings({...localSettings, weight_bia: parseInt(e.target.value)})}
                className="w-full h-1.5 bg-gray-200 dark:bg-slate-600 rounded-lg cursor-pointer accent-blue-600"
              />
            </div>
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">Mental (%)</label>
                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localSettings.weight_mental}
                    onChange={(e) => setLocalSettings({...localSettings, weight_mental: parseInt(e.target.value) || 0})}
                    className="w-16 px-2 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-slate-700 border border-blue-200 dark:border-slate-600 rounded focus:outline-none focus:border-blue-500 text-right"
                  />
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">%</span>
                </div>
              </div>
              <input
                type="range"
                min="0" max="100"
                value={localSettings.weight_mental}
                onChange={(e) => setLocalSettings({...localSettings, weight_mental: parseInt(e.target.value)})}
                className="w-full h-1.5 bg-gray-200 dark:bg-slate-600 rounded-lg cursor-pointer accent-blue-600"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-sm font-semibold text-gray-700 dark:text-gray-200">Tidur (%)</label>
                <div className="flex items-center space-x-1">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={localSettings.weight_tidur}
                    onChange={(e) => setLocalSettings({...localSettings, weight_tidur: parseInt(e.target.value) || 0})}
                    className="w-16 px-2 py-1 text-xs font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-slate-700 border border-blue-200 dark:border-slate-600 rounded focus:outline-none focus:border-blue-500 text-right"
                  />
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">%</span>
                </div>
              </div>
              <input
                type="range"
                min="0" max="100"
                value={localSettings.weight_tidur}
                onChange={(e) => setLocalSettings({...localSettings, weight_tidur: parseInt(e.target.value)})}
                className="w-full h-1.5 bg-gray-200 dark:bg-slate-600 rounded-lg cursor-pointer accent-blue-600"
              />
            </div>

            <div className="p-4 bg-blue-50 dark:bg-blue-900/50 rounded-xl flex justify-between items-center mt-6">
              <span className="text-sm font-bold text-gray-900 dark:text-white">Total Bobot</span>
              <span className={`text-sm font-bold ${
                (localSettings.weight_fisik + localSettings.weight_bia + localSettings.weight_mental + localSettings.weight_tidur) === 100 
                ? "text-green-600 dark:text-green-400" 
                : "text-red-600 dark:text-red-400"
              }`}>
                {localSettings.weight_fisik + localSettings.weight_bia + localSettings.weight_mental + localSettings.weight_tidur}%
              </span>
            </div>
          </div>

          <button
            onClick={handleSaveWeights}
            disabled={isSavingWeights || saveSuccessWeights}
            className={`w-full py-2.5 flex items-center justify-center space-x-2 text-white text-sm font-bold rounded-lg transition-all duration-300 mt-6 ${saveSuccessWeights ? "bg-green-500 hover:bg-green-600" : "bg-blue-600 hover:bg-blue-700 disabled:opacity-50"}`}
          >
            {isSavingWeights ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> <span>Menyimpan...</span></>
            ) : saveSuccessWeights ? (
              <><CheckCircle className="w-4 h-4" /> <span>Berhasil Disimpan</span></>
            ) : (
              <><Save className="w-4 h-4" /> <span>Simpan Bobot</span></>
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
