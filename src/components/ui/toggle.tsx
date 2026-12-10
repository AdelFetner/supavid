"use client"

import { Toggle as TogglePrimitive } from "@base-ui/react/toggle"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const toggleVariants = cva(
  "group/toggle inline-flex items-center justify-center gap-1.5 rounded-lg border border-transparent text-[13px] font-medium tracking-[-0.008em] whitespace-nowrap text-[#9ba3b4] transition-[color,background-color,border-color,box-shadow] duration-150 outline-none select-none hover:bg-white/[0.045] hover:text-foreground focus-ring-crisp disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/25 aria-pressed:border-white/[0.13] aria-pressed:bg-gradient-to-b aria-pressed:from-[#262c3a] aria-pressed:to-[#1b202b] aria-pressed:text-foreground aria-pressed:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)] data-[state=on]:border-white/[0.13] data-[state=on]:bg-gradient-to-b data-[state=on]:from-[#262c3a] data-[state=on]:to-[#1b202b] data-[state=on]:text-foreground data-[state=on]:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_6px_rgba(0,0,0,0.45)] [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border-white/[0.08] bg-transparent hover:border-white/[0.14] hover:bg-white/[0.05]",
      },
      size: {
        default: "h-8 min-w-8 px-3 text-xs",
        sm: "h-7 min-w-7 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 min-w-9 px-3.5 text-[13px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Toggle({
  className,
  variant = "default",
  size = "default",
  ...props
}: TogglePrimitive.Props & VariantProps<typeof toggleVariants>) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(toggleVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Toggle, toggleVariants }
