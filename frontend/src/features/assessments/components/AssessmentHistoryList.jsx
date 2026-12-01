import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

const METRIC_CATEGORIES = ["Fisik & BIA", "Mental & Tidur", "ERP"];

export default function AssessmentHistoryList({
  assessments = [],
  emptyMessage = "Belum ada riwayat assessment.",
}) {
  const [expandedAssessments, setExpandedAssessments] = useState({});

  const toggleAssessment = (id) => {
    setExpandedAssessments((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!assessments || assessments.length === 0) {
    return (
      <div className="py-8 text-center bg-gray-50/60 dark:bg-slate-900/40 rounded-2xl border border-dashed border-gray-200 dark:border-slate-700">
        <p className="text-sm font-medium text-gray-500 dark:text-gray-300">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {assessments.map((a) => (
        <div
          key={a.id}
          className="border border-gray-100 dark:border-slate-700 rounded-xl overflow-hidden transition-colors"
        >
          <div
            className="p-4 hover:bg-gray-50 dark:hover:bg-slate-900/60 cursor-pointer flex justify-between items-center bg-white dark:bg-slate-800"
            onClick={() => toggleAssessment(a.id)}
          >
            <div className="flex-1 min-w-0 pr-4">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900 dark:text-white text-sm">
                    Assessment {new Date(a.date).toLocaleDateString("id-ID")}
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
                    {a.metrics?.length || 0} metrik
                  </span>
                </div>
                <span className="text-xs text-gray-500 dark:text-gray-300">
                  Oleh: {a.assessor_name || "Sistem"}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                {a.notes || "Tidak ada catatan."}
              </p>
            </div>
            <div className="text-gray-400 shrink-0">
              {expandedAssessments[a.id] ? (
                <ChevronUp className="w-5 h-5" />
              ) : (
                <ChevronDown className="w-5 h-5" />
              )}
            </div>
          </div>

          {expandedAssessments[a.id] && (
            <div className="bg-gray-50 dark:bg-slate-900/60 p-4 border-t border-gray-100 dark:border-slate-700">
              {a.metrics && a.metrics.length > 0 ? (
                METRIC_CATEGORIES.map((cat) => {
                  const catMetrics = a.metrics.filter((m) => m.metric_category === cat);
                  if (catMetrics.length === 0) return null;
                  return (
                    <div key={cat} className="mb-4 last:mb-0">
                      <h4 className="text-xs font-bold text-gray-900 dark:text-white mb-2 uppercase tracking-wide border-b border-gray-200 dark:border-slate-600 pb-1">
                        {cat}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 mt-2">
                        {catMetrics.map((m, idx) => (
                          <div key={idx} className="flex justify-between text-xs pb-1">
                            <span className="text-gray-600 dark:text-gray-200">{m.metric_name}</span>
                            <span className="font-semibold text-gray-900 dark:text-white">{m.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-gray-500 dark:text-gray-400 italic">
                  Tidak ada rincian metrik yang tercatat untuk sesi asesmen ini.
                </p>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
