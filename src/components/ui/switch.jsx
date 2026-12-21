import { Switch as SwitchPrimitive } from '@base-ui/react/switch'
import { cn } from '../../lib/utils.js'

export function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      className={cn('relative inline-flex h-[22px] w-[38px] shrink-0 cursor-pointer items-center rounded-full bg-white/[0.1] outline-none transition-colors data-[checked]:bg-[#8059eb] focus-visible:ring-2 focus-visible:ring-[#9b7aff]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#12151b] data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50', className)}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-4 translate-x-[3px] rounded-full bg-white/70 shadow-sm transition-transform data-[checked]:translate-x-[19px] data-[checked]:bg-white" />
    </SwitchPrimitive.Root>
  )
}
