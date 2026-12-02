import { type ComponentProps } from 'react'
import { cn } from '@/lib/utils.ts'

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'flex h-10 w-full rounded-[2px] border border-heading/30 bg-page px-3 py-2 text-base font-light text-body outline-none placeholder:text-body/60 focus-visible:border-title disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
