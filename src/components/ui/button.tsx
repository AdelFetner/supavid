import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-[13px] font-medium tracking-[-0.008em] whitespace-nowrap transition-[background-color,border-color,box-shadow,transform,color] duration-150 ease-studio outline-none select-none focus-ring-crisp disabled:pointer-events-none disabled:opacity-45 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/30 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "btn-tactile-primary font-semibold",
        outline: "btn-tactile-keycap",
        secondary:
          "border-white/[0.1] bg-surface-elevated text-secondary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_1px_2px_rgba(0,0,0,0.45)] hover:border-white/[0.18] hover:bg-surface-floating active:translate-y-px",
        ghost:
          "border-transparent bg-transparent text-muted-foreground hover:bg-white/[0.06] hover:text-foreground active:bg-white/[0.09]",
        destructive:
          "border-red-500/30 bg-red-500/14 text-red-200 shadow-[inset_0_1px_0_rgba(255,170,170,0.12)] hover:border-red-500/45 hover:bg-red-500/22 active:translate-y-px",
        link: "text-primary-soft underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-9 gap-1.5 px-3.5 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        xs: "h-7 gap-1 rounded-md px-2.5 text-xs [&_svg:not([class*='size-'])]:size-3",
        sm: "h-8 gap-1.5 rounded-lg px-3 text-xs [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-10 gap-2 rounded-xl px-4 text-sm [&_svg:not([class*='size-'])]:size-4",
        icon: "size-9",
        "icon-xs": "size-7 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8 rounded-lg [&_svg:not([class*='size-'])]:size-3.5",
        "icon-lg": "size-10 rounded-xl",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
