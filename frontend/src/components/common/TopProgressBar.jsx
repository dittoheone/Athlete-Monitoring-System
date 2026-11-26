import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

export default function TopProgressBar() {
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isLoading = isFetching > 0 || isMutating > 0;
  
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let interval;
    let timeout;

    if (isLoading) {
      setVisible(true);
      setProgress(10);
      
      // Simulate progress
      interval = setInterval(() => {
        setProgress(old => {
          if (old >= 90) {
            clearInterval(interval);
            return old;
          }
          return old + Math.random() * 15;
        });
      }, 300);
    } else if (visible) {
      // Complete the progress bar when loading finishes
      setProgress(100);
      
      // Hide after a short delay
      timeout = setTimeout(() => {
        setVisible(false);
        setTimeout(() => setProgress(0), 200); // Reset progress after fade out
      }, 400);
    }

    return () => {
      clearInterval(interval);
      clearTimeout(timeout);
    };
  }, [isLoading, visible]);

  if (!visible && progress === 0) return null;

  return (
    <div className="fixed top-0 left-0 w-full h-1 z-[100] pointer-events-none">
      <div 
        className="h-full bg-blue-600 transition-all ease-out"
        style={{ 
          width: `${progress}%`,
          transitionDuration: isLoading ? '300ms' : '200ms',
          opacity: visible ? 1 : 0
        }}
      >
        <div className="absolute top-0 right-0 h-full w-[100px] shadow-[0_0_10px_#2563eb,0_0_5px_#2563eb] rotate-3 -translate-y-[2px]" />
      </div>
    </div>
  );
}
