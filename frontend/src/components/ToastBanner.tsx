import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { motionScale, motionSpring, motionTween } from '../lib/motion';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'error';
  text: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2"
    >
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 12, transform: `scale(${motionScale.toast})` }}
            animate={{ opacity: 1, y: 0, transform: 'scale(1)' }}
            exit={{ opacity: 0, y: 8, transition: motionTween.dismiss }}
            transition={motionSpring.toast}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-[0_10px_30px_rgba(2,16,36,0.14)] ${
              toast.tone === 'success' ? 'border-[#15803D]/30' : 'border-[#DC2626]/30'
            }`}
          >
            {toast.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" strokeWidth={1.75} />
            ) : (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#DC2626]" strokeWidth={1.75} />
            )}
            <p className="text-sm leading-5 text-[#12161F]">{toast.text}</p>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss notification"
              className="ml-auto rounded p-0.5 text-[#64748B] transition-colors hover:text-[#12161F]"
            >
              <X className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
