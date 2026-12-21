import { Slider as SliderPrimitive } from '@base-ui/react/slider'
import { cn } from '../../lib/utils.js'

export function Slider({ className, 'aria-label': ariaLabel, ...props }) {
  return (
    <SliderPrimitive.Root className={cn('relative flex h-[18px] w-full touch-none select-none items-center', className)} {...props}>
      <SliderPrimitive.Control className="flex w-full items-center">
        <SliderPrimitive.Track className="relative h-1 w-full overflow-hidden rounded-full bg-white/[0.1]">
          <SliderPrimitive.Indicator className="h-full rounded-full bg-[#946cff]" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb getAriaLabel={() => ariaLabel || 'Value'} className="size-4 rounded-full border-[3px] border-[#15181e] bg-[#946cff] shadow-[0_0_0_1px_#946cff,0_3px_10px_rgba(0,0,0,.5)] outline-none focus-visible:ring-2 focus-visible:ring-[#b7a5ff]/70" />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  )
}
