import { useState, useRef, useEffect } from 'react';
import { Clock } from 'lucide-react';

export default function CustomTimePicker({ value, onChange, label }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  // Parse initial value
  const [hours, setHours] = useState(value ? value.split(':')[0] : '08');
  const [minutes, setMinutes] = useState(value ? value.split(':')[1] : '00');

  useEffect(() => {
    if (value) {
      setHours(value.split(':')[0]);
      setMinutes(value.split(':')[1]);
    }
  }, [value]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectTime = (h, m) => {
    setHours(h);
    setMinutes(m);
    onChange(`${h}:${m}`);
    setIsOpen(false);
  };

  const handleHourChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    if (parseInt(val) > 23) val = '23';
    setHours(val);
    if (val.length === 2) {
      onChange(`${val}:${minutes}`);
    }
  };

  const handleMinuteChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.length > 2) val = val.slice(0, 2);
    if (parseInt(val) > 59) val = '59';
    setMinutes(val);
    if (val.length === 2) {
      onChange(`${hours}:${val}`);
    }
  };

  const pad = (n) => n.toString().padStart(2, '0');

  return (
    <div className="relative" ref={dropdownRef}>
      {label && <label className="block text-sm font-semibold text-gray-700 dark:text-gray-200 mb-1">{label}</label>}
      <div 
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-4 py-2 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-600 rounded-xl focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 transition-all flex items-center cursor-pointer"
      >
        <Clock className="w-4 h-4 text-gray-400 mr-2" />
        <div className="flex items-center text-gray-900 dark:text-white font-medium">
          <input 
            type="text" 
            value={hours} 
            onChange={handleHourChange}
            onBlur={() => {
              const h = pad(hours || '0');
              setHours(h);
              onChange(`${h}:${minutes}`);
            }}
            className="w-6 text-center bg-transparent outline-none p-0 truncate" 
            placeholder="00"
          />
          <span className="mx-0.5 text-gray-400 font-bold">:</span>
          <input 
            type="text" 
            value={minutes} 
            onChange={handleMinuteChange}
            onBlur={() => {
              const m = pad(minutes || '0');
              setMinutes(m);
              onChange(`${hours}:${m}`);
            }}
            className="w-6 text-center bg-transparent outline-none p-0 truncate" 
            placeholder="00"
          />
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-2 p-3 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-gray-100 dark:border-slate-700 w-64">
          <div className="text-xs font-semibold text-gray-500 dark:text-gray-200 mb-3 text-center uppercase tracking-wider">Pilih Waktu</div>
          <div className="flex gap-2">
            {/* Hours Column */}
            <div className="flex-1 h-48 overflow-y-auto border-r border-gray-100 dark:border-slate-700 pr-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              <style>{`
                div::-webkit-scrollbar {
                  display: none;
                }
              `}</style>
              <div className="text-xs font-semibold text-gray-400 mb-2 sticky top-0 bg-white dark:bg-slate-800 pb-1">Jam</div>
              <div className="space-y-1">
                {Array.from({ length: 24 }).map((_, i) => {
                  const h = pad(i);
                  return (
                    <button
                      key={`h-${i}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHours(h);
                        onChange(`${h}:${minutes}`);
                      }}
                      className={`w-full py-1.5 text-sm rounded-lg transition-colors ${
                        hours === h 
                          ? 'bg-blue-600 text-white font-medium' 
                          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:bg-slate-700'
                      }`}
                    >
                      {h}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minutes Column */}
            <div className="flex-1 h-48 overflow-y-auto pl-1" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
              <div className="text-xs font-semibold text-gray-400 mb-2 sticky top-0 bg-white dark:bg-slate-800 pb-1">Menit</div>
              <div className="space-y-1">
                {Array.from({ length: 60 }).map((_, i) => {
                  if (i % 5 !== 0) return null; // Show every 5 mins for cleaner UI
                  const m = pad(i);
                  return (
                    <button
                      key={`m-${i}`}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMinutes(m);
                        onChange(`${hours}:${m}`);
                        setIsOpen(false);
                      }}
                      className={`w-full py-1.5 text-sm rounded-lg transition-colors ${
                        minutes === m 
                          ? 'bg-blue-600 text-white font-medium' 
                          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:bg-slate-700'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          
          <div className="mt-3 pt-3 border-t border-gray-100 dark:border-slate-700 flex justify-between gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectTime('08', '00');
              }}
              className="flex-1 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-lg hover:bg-blue-100 dark:bg-blue-900/30 transition-colors"
            >
              08:00
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectTime('15', '00');
              }}
              className="flex-1 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 rounded-lg hover:bg-blue-100 dark:bg-blue-900/30 transition-colors"
            >
              15:00
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
