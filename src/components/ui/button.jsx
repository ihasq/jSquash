import { Button as ButtonPrimitive } from '@base-ui/react/button'
import { cva } from 'class-variance-authority'
import { cn } from '../../lib/utils.js'

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[#9b7aff]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#12151b] disabled:pointer-events-none disabled:opacity-50 data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-[#8b61ff] text-white shadow-lg shadow-violet-950/25 hover:bg-[#9b78ff]',
        secondary: 'bg-white/[0.1] text-white hover:bg-white/[0.15]',
        outline: 'border border-white/[0.1] bg-transparent text-white/65 hover:bg-white/[0.06] hover:text-white',
        ghost: 'text-white/50 hover:bg-white/[0.07] hover:text-white',
      },
      size: {
        default: 'h-10 px-4',
        sm: 'h-9 px-3 text-xs',
        icon: 'size-9 p-0',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, ...props }) {
  return <ButtonPrimitive className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
