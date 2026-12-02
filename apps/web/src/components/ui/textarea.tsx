import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils.ts'

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-24 w-full rounded-[2px] border border-heading/30 bg-page px-3 py-2 text-base font-light text-body outline-none placeholder:text-body/60 focus-visible:border-title disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
