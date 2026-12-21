import { Select as SelectPrimitive } from '@base-ui/react/select'
import { CheckmarkRegular, ChevronDownRegular } from '@fluentui/react-icons'
import { cn } from '../../lib/utils.js'

export const Select = SelectPrimitive.Root
export const SelectValue = SelectPrimitive.Value

export function SelectTrigger({ className, children, ...props }) {
  return (
    <SelectPrimitive.Trigger
      className={cn('flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-white/[0.09] bg-black/20 px-3 text-left text-xs font-semibold text-white/75 outline-none transition hover:bg-white/[0.04] focus-visible:border-[#8e6aff]/70 focus-visible:ring-2 focus-visible:ring-[#8e6aff]/15 data-[popup-open]:border-[#8e6aff]/60', className)}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="ml-auto shrink-0 text-white/35">
        <ChevronDownRegular fontSize={16} />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

export function SelectContent({ className, children, ...props }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Positioner alignItemWithTrigger={false} sideOffset={6} className="z-[100] outline-none" {...props}>
        <SelectPrimitive.Popup className={cn('max-h-[min(22rem,var(--available-height))] min-w-[var(--anchor-width)] origin-[var(--transform-origin)] overflow-y-auto rounded-xl border border-white/[0.1] bg-[#171b22]/98 p-1.5 text-white shadow-2xl shadow-black/60 backdrop-blur-xl outline-none transition data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0', className)}>
          {children}
        </SelectPrimitive.Popup>
      </SelectPrimitive.Positioner>
    </SelectPrimitive.Portal>
  )
}

export function SelectItem({ className, children, ...props }) {
  return (
    <SelectPrimitive.Item
      className={cn('relative flex min-h-9 cursor-default select-none items-center gap-2 rounded-lg py-2 pl-3 pr-9 text-[11px] font-semibold text-white/55 outline-none data-[highlighted]:bg-white/[0.07] data-[highlighted]:text-white data-[selected]:text-[#b8a4ff]', className)}
      {...props}
    >
      <SelectPrimitive.ItemText className="min-w-0 flex-1">{children}</SelectPrimitive.ItemText>
      <SelectPrimitive.ItemIndicator className="absolute right-3 grid place-items-center text-[#a98cff]">
        <CheckmarkRegular fontSize={14} />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}
