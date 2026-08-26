import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

export const InitialLoader: React.FC<{ onComplete?: () => void }> = ({ onComplete }) => {
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress(prev => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => {
            setLoading(false);
            onComplete?.();
          }, 300);
          return 100;
        }
        return prev + 15;
      });
    }, 100);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          key="initial-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background"
        >
          <div className="w-full max-w-xs flex flex-col items-center px-6 text-center">
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.15 }}
              className="text-xs uppercase tracking-widest text-foreground-secondary mb-4"
            >
              Connecting farms to better markets
            </motion.p>

            {/* Subtle Progress Bar */}
            <div className="w-full h-1 bg-border rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-brand-deep rounded-full transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
            
            <span className="text-[10px] font-mono text-foreground-muted mt-3">
              {progress}%
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
