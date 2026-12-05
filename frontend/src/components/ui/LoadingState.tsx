import { Loader2 } from 'lucide-react';

export const LoadingState = ({ text = 'Loading data...' }: { text?: string }) => (
  <div className="flex flex-col items-center justify-center p-10 space-y-2.5 min-h-[220px]">
    <Loader2 className="h-6 w-6 text-zinc-900 animate-spin" />
    <p className="text-xs font-medium text-zinc-500">{text}</p>
  </div>
);

export const LoadingOverlay = () => (
  <div className="fixed inset-0 bg-zinc-50/90 backdrop-blur-xs flex flex-col items-center justify-center z-50 gap-3">
    <div className="w-10 h-10 rounded-lg bg-zinc-900 text-white font-semibold flex items-center justify-center shadow-sm text-xs tracking-tight">
      Swift
    </div>
    <Loader2 className="h-5 w-5 text-zinc-900 animate-spin" />
  </div>
);
