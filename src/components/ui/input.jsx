import { cn } from '../../lib/utils.js'

export function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      className={cn('h-9 w-full rounded-lg border border-white/[0.09] bg-black/20 px-3 text-xs text-white/80 outline-none transition placeholder:text-white/25 focus:border-[#8e6aff]/70 focus:ring-2 focus:ring-[#8e6aff]/15 disabled:cursor-not-allowed disabled:opacity-50', className)}
      {...props}
    />
  )
}
