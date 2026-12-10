import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"

const badgeVariants = cva(
  "group/badge inline-flex min-h-[22px] w-fit shrink-0 items-center justify-center gap-1 overflow-hidden border px-2 py-0.5 text-[11px] leading-none font-semibold tracking-[0.01em] whitespace-nowrap tabular-nums transition-colors focus-ring-crisp [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default:
          "border-orange-300/30 bg-gradient-to-b from-[#f05220] to-[#cc380b] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]",
        accent:
          "border-[#ff5e2b]/35 bg-[#ff5e2b]/14 text-[#ff9c7a]",
        secondary:
          "border-white/[0.11] bg-surface-elevated text-[#e6eaf2] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
        outline:
          "border-white/[0.14] bg-transparent text-foreground/90",
        glass:
          "border-white/[0.16] bg-[#090b10]/88 text-white shadow-[0_2px_8px_rgba(0,0,0,0.55)]",
        success:
          "border-emerald-400/30 bg-emerald-500/14 text-emerald-300",
        warning:
          "border-amber-400/30 bg-amber-500/14 text-amber-200",
        destructive:
          "border-red-400/30 bg-red-500/15 text-red-200",
        ghost:
          "border-transparent bg-transparent text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
        link: "border-transparent text-primary-soft underline-offset-4 hover:underline",
      },
      shape: {
        pill: "rounded-full",
        tag: "rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      shape: "pill",
    },
  }
)

function Badge({
  className,
  variant = "default",
  shape = "pill",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant, shape }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
