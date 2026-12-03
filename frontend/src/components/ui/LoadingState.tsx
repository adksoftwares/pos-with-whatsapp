import { Loader2 } from 'lucide-react';

export const LoadingState = ({ text = 'Loading data...' }: { text?: string }) => (
  <div className="flex flex-col items-center justify-center p-10 space-y-3 min-h-[220px]">
    <Loader2 className="h-8 w-8 text-[#12315c] animate-spin" />
    <p className="text-xs font-semibold text-slate-500">{text}</p>
  </div>
);

export const LoadingOverlay = () => (
  <div className="fixed inset-0 bg-slate-50/90 backdrop-blur-xs flex flex-col items-center justify-center z-50 gap-3">
    <div className="w-12 h-12 rounded-2xl bg-[#0b1f3a] text-white font-black flex items-center justify-center shadow-lg text-sm">
      POS
    </div>
    <Loader2 className="h-6 w-6 text-emerald-600 animate-spin" />
  </div>
);
