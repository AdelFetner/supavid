import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "surface-recessed flex field-sizing-content min-h-20 w-full rounded-lg px-3 py-2 text-sm text-foreground transition-[border-color,box-shadow,background-color] duration-150 outline-none placeholder:text-muted-foreground/75 hover:border-border-strong focus-visible:border-primary/70 focus-visible:ring-2 focus-visible:ring-primary/25 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive/75 aria-invalid:ring-2 aria-invalid:ring-destructive/25",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
