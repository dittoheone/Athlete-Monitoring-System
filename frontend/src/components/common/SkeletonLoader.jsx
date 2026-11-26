export function SkeletonCard({ className = "" }) {
  return (
    <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 p-5 relative overflow-hidden ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-gray-100/60 dark:via-slate-700/40 to-transparent" />
      <div className="flex items-center justify-between mb-4">
        <div className="w-24 h-4 bg-gray-200 dark:bg-slate-700 rounded-md"></div>
        <div className="w-10 h-10 bg-gray-200 dark:bg-slate-700 rounded-xl"></div>
      </div>
      <div className="w-20 h-8 bg-gray-200 dark:bg-slate-700 rounded-lg mb-2"></div>
      <div className="w-32 h-3 bg-gray-100 dark:bg-slate-700/60 rounded-md"></div>
    </div>
  );
}

export function SkeletonList({ count = 3, className = "" }) {
  return (
    <div className={`space-y-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="p-4 bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 flex items-center justify-between relative overflow-hidden shadow-sm">
          <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-gray-100/60 dark:via-slate-700/40 to-transparent" />
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gray-200 dark:bg-slate-700 rounded-2xl shrink-0"></div>
            <div>
              <div className="w-36 h-4 bg-gray-200 dark:bg-slate-700 rounded-md mb-2"></div>
              <div className="w-24 h-3 bg-gray-100 dark:bg-slate-700/60 rounded-md"></div>
            </div>
          </div>
          <div className="w-20 h-8 bg-gray-200 dark:bg-slate-700 rounded-xl shrink-0"></div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 4, className = "" }) {
  return (
    <div className={`bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden relative ${className}`}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-gray-100/60 dark:via-slate-700/40 to-transparent z-10 pointer-events-none" />
      <div className="p-6 border-b border-gray-100 dark:border-slate-700 bg-gray-50/50 dark:bg-slate-900/30 flex items-center justify-between">
        <div className="w-40 h-6 bg-gray-200 dark:bg-slate-700 rounded-lg"></div>
        <div className="w-24 h-8 bg-gray-200 dark:bg-slate-700 rounded-xl"></div>
      </div>
      <div className="p-0">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-100 dark:border-slate-700">
              {Array.from({ length: columns }).map((_, i) => (
                <th key={i} className="px-6 py-4">
                  <div className="w-24 h-4 bg-gray-200 dark:bg-slate-700 rounded-md"></div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50 dark:divide-slate-700/50">
            {Array.from({ length: rows }).map((_, i) => (
              <tr key={i}>
                {Array.from({ length: columns }).map((_, j) => (
                  <td key={j} className="px-6 py-4">
                    <div className="w-full h-4 bg-gray-100 dark:bg-slate-700/70 rounded-md"></div>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
