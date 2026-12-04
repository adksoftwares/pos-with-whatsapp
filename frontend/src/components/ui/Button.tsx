import React from 'react';
import { cn } from '../../utils/cn';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'success' | 'danger' | 'ghost' | 'outline';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', isLoading, leftIcon, children, disabled, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-1.5 font-medium rounded-lg transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-45 disabled:pointer-events-none cursor-pointer';

    const variants = {
      primary: 'bg-zinc-900 text-white hover:bg-zinc-800 focus:ring-zinc-900 shadow-[0_1px_2px_rgba(0,0,0,0.06)]',
      success: 'bg-emerald-600 text-white hover:bg-emerald-700 focus:ring-emerald-600 shadow-[0_1px_2px_rgba(0,0,0,0.06)]',
      secondary: 'bg-white text-zinc-700 hover:bg-zinc-50 border border-zinc-200 focus:ring-zinc-300 shadow-[0_1px_2px_rgba(0,0,0,0.02)]',
      outline: 'bg-transparent text-zinc-700 border border-zinc-300 hover:bg-zinc-100 focus:ring-zinc-300',
      danger: 'bg-rose-600 text-white hover:bg-rose-700 focus:ring-rose-600',
      ghost: 'bg-transparent text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 focus:ring-zinc-300',
    };

    const sizes = {
      xs: 'h-7 px-2.5 text-xs',
      sm: 'h-8 px-3 text-xs',
      md: 'h-9 px-3.5 text-sm',
      lg: 'h-11 px-5 text-sm font-semibold',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> : leftIcon}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
