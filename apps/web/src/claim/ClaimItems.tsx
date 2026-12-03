import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm, useWatch, type UseFormRegister } from 'react-hook-form'
import { Button } from '@/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.tsx'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { Textarea } from '@/components/ui/textarea.tsx'
import { cn } from '@/lib/utils.ts'
import { localCalendarDate } from './local-date.ts'
import {
  CLAIM_CATEGORIES,
  claimItemFormSchema,
  claimItemSchema,
  formatCents,
  parseMoneyToCents,
  previewTotal,
  type ClaimItem,
  type ClaimItemFormValues,
} from '@claims-app/schema'

export type ClaimListItem = ClaimItem & { attachment: File }

type ClaimItemsProps = {
  today?: string
  project?: string
  initialItems?: ClaimListItem[]
  onItemsChange?: (items: ClaimListItem[]) => void
}

type ItemDialogState = { mode: 'add' } | { mode: 'edit'; id: string }

const controlClass =
  'flex h-10 w-full rounded-[2px] border border-heading/30 bg-page px-3 text-base font-light text-body outline-none focus-visible:border-title'
const errorClass = 'border-[#B42318] focus-visible:border-[#B42318]'

export function ClaimItems({
  today = localCalendarDate(),
  project = '',
  initialItems = [],
  onItemsChange,
}: ClaimItemsProps) {
  const [items, setItems] = useState<ClaimListItem[]>(initialItems)
  const [dialog, setDialog] = useState<ItemDialogState | null>(null)

  function publish(next: ClaimListItem[]) {
    setItems(next)
    onItemsChange?.(next)
  }

  function save(item: ClaimItem, attachment: File) {
    const stored = { ...item, attachment }
    const next =
      dialog?.mode === 'edit'
        ? items.map((existing) => (existing.id === dialog.id ? { ...stored, id: dialog.id } : existing))
        : [...items, stored]
    publish(next)
    setDialog(null)
  }

  function duplicate(id: string) {
    const source = items.find((item) => item.id === id)
    if (source === undefined) {
      return
    }

    publish([
      ...items,
      {
        ...source,
        id: crypto.randomUUID(),
        attachment: copyAttachment(source.attachment),
      },
    ])
  }

  function remove(id: string) {
    publish(items.filter((item) => item.id !== id))
  }

  const editing = dialog?.mode === 'edit' ? items.find((item) => item.id === dialog.id) : undefined

  return (
    <section aria-labelledby="claim-items-heading" className="flex max-w-xl flex-col gap-6">
      <h2 id="claim-items-heading" className="m-0 text-2xl font-medium text-heading">
        Items
      </h2>
      {items.length === 0 ? (
        <p className="m-0">No items yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-3 bg-page px-4 py-3">
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-4">
                <span>{item.date}</span>
                <span>{item.description}</span>
                <span>{formatCents(item.totalCents)}</span>
                <span>{item.attachmentName}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDialog({ mode: 'edit', id: item.id })}
                >
                  Edit
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => duplicate(item.id)}>
                  Duplicate
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => remove(item.id)}>
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button type="button" className="self-start" onClick={() => setDialog({ mode: 'add' })}>
        Add item
      </Button>
      <Dialog
        open={dialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDialog(null)
          }
        }}
      >
        <DialogContent className="max-h-[calc(100vh-2rem)] overflow-y-auto">
          {dialog !== null && (dialog.mode === 'add' || editing !== undefined) ? (
            <ItemDialog
              key={dialog.mode === 'edit' ? dialog.id : 'add'}
              mode={dialog.mode}
              today={today}
              project={project}
              initial={
                editing === undefined
                  ? undefined
                  : { id: editing.id, values: formValuesFromItem(editing), attachment: editing.attachment }
              }
              onCancel={() => setDialog(null)}
              onSave={save}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  )
}

function ItemDialog({
  mode,
  today,
  project,
  initial,
  onCancel,
  onSave,
}: {
  mode: 'add' | 'edit'
  today: string
  project: string
  initial?: {
    id: string
    values: ClaimItemFormValues
    attachment: File
  }
  onCancel: () => void
  onSave: (item: ClaimItem, attachment: File) => void
}) {
  const [attachment, setAttachment] = useState<File | null>(initial?.attachment ?? null)
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ClaimItemFormValues>({
    resolver: zodResolver(claimItemFormSchema),
    defaultValues: initial?.values ?? {
      date: today,
      description: '',
      cost: '',
      vat: '',
      ref: '',
      category: '',
      chargeable: '',
      project: '',
      costingMonth: '',
      comments: project,
      attachmentName: '',
      attachmentBytes: 0,
    },
  })
  const cost = useWatch({ control, name: 'cost' })
  const vat = useWatch({ control, name: 'vat' })
  const attachmentName = useWatch({ control, name: 'attachmentName' })
  const total = previewTotal(cost, vat)

  function onValid(values: ClaimItemFormValues) {
    const costCents = parseMoneyToCents(values.cost)
    const vatCents = parseMoneyToCents(values.vat)
    if (costCents === undefined || vatCents === undefined || attachment === null) {
      if (attachment === null) {
        setError('attachmentName', { message: 'Attachment is required' })
      }
      return
    }

    const parsed = claimItemSchema.safeParse({
      id: initial?.id ?? crypto.randomUUID(),
      date: values.date,
      description: values.description,
      cost: values.cost,
      vat: values.vat,
      total: formatCents(costCents + vatCents),
      attachmentName: attachment.name.trim(),
      ref: values.ref,
      chargeable: values.chargeable,
      project: values.project,
      costingMonth: values.costingMonth,
      comments: values.comments,
      ...(values.category === '' ? {} : { category: values.category }),
    })
    if (!parsed.success) {
      setError('description', { message: 'This item could not be saved.' })
      return
    }

    onSave(parsed.data, attachment)
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        void handleSubmit(onValid, () => {
          requestAnimationFrame(() => {
            const field = document.querySelector<HTMLElement>('[role="dialog"] [aria-invalid="true"]')
            if (field === null) {
              return
            }
            if (typeof field.scrollIntoView === 'function') {
              field.scrollIntoView({ block: 'nearest' })
            }
            field.focus()
          })
        })(event)
      }}
    >
      <DialogHeader className="pr-12">
        <DialogTitle>{mode === 'edit' ? 'Edit item' : 'Add item'}</DialogTitle>
        <DialogDescription>Date, description, cost, VAT, and one attachment are required.</DialogDescription>
      </DialogHeader>
      <ItemInput
        id="item-date"
        label="Date"
        type="date"
        required
        error={errors.date?.message}
        register={register}
        name="date"
      />
      <ItemInput
        id="item-description"
        label="Description"
        required
        error={errors.description?.message}
        register={register}
        name="description"
      />
      <ItemInput
        id="item-cost"
        label="Cost"
        required
        inputMode="decimal"
        error={errors.cost?.message}
        register={register}
        name="cost"
      />
      <ItemInput
        id="item-vat"
        label="VAT"
        required
        inputMode="decimal"
        error={errors.vat?.message}
        register={register}
        name="vat"
      />
      <div className="flex flex-col gap-2">
        <Label htmlFor="item-total">Total</Label>
        <Input id="item-total" readOnly tabIndex={0} value={total} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="item-attachment">Attachment</Label>
        <Input
          id="item-attachment"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
          aria-required="true"
          aria-invalid={errors.attachmentName !== undefined}
          aria-describedby={errors.attachmentName ? 'item-attachment-error' : undefined}
          className={cn('h-auto py-2', errors.attachmentName ? errorClass : undefined)}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file === undefined) {
              return
            }
            setAttachment(file)
            setValue('attachmentName', file.name)
            setValue('attachmentBytes', file.size)
          }}
        />
        {attachmentName.trim() !== '' ? <p className="m-0 text-sm text-body">{attachmentName.trim()}</p> : null}
        {errors.attachmentName ? (
          <p id="item-attachment-error" role="alert" className="m-0 text-sm font-normal text-[#B42318]">
            {errors.attachmentName.message}
          </p>
        ) : null}
      </div>
      <fieldset className="m-0 flex flex-col gap-6 border-0 p-0">
        <legend className="text-sm font-normal text-heading">More details</legend>
        <ItemInput id="item-ref" label="Ref" error={errors.ref?.message} register={register} name="ref" />
        <div className="flex flex-col gap-2">
          <Label htmlFor="item-category">Category</Label>
          <select
            id="item-category"
            className={controlClass}
            {...register('category')}
          >
            <option value=""> </option>
            {CLAIM_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="item-chargeable">Chargeable</Label>
          <select id="item-chargeable" className={controlClass} {...register('chargeable')}>
            <option value=""> </option>
            <option value="Y">Y</option>
            <option value="N">N</option>
          </select>
        </div>
        <ItemInput
          id="item-project"
          label="Project"
          error={errors.project?.message}
          register={register}
          name="project"
        />
        <ItemInput
          id="item-costing-month"
          label="Costing month"
          error={errors.costingMonth?.message}
          register={register}
          name="costingMonth"
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="item-comments">Comments</Label>
          <Textarea id="item-comments" {...register('comments')} />
        </div>
      </fieldset>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit">Save</Button>
      </DialogFooter>
    </form>
  )
}

function formValuesFromItem(item: ClaimListItem): ClaimItemFormValues {
  return {
    date: item.date,
    description: item.description,
    cost: formatCents(item.costCents),
    vat: formatCents(item.vatCents),
    ref: item.ref,
    category: item.category?.name ?? '',
    chargeable: item.chargeable,
    project: item.project,
    costingMonth: item.costingMonth,
    comments: item.comments,
    attachmentName: item.attachment.name,
    attachmentBytes: item.attachment.size,
  }
}

function copyAttachment(file: File): File {
  return new File([file], file.name, { type: file.type, lastModified: file.lastModified })
}

function ItemInput({
  id,
  label,
  type = 'text',
  required = false,
  inputMode,
  error,
  register,
  name,
}: {
  id: string
  label: string
  type?: 'text' | 'date'
  required?: boolean
  inputMode?: 'decimal'
  error: string | undefined
  register: UseFormRegister<ClaimItemFormValues>
  name: keyof ClaimItemFormValues
}) {
  const invalid = error !== undefined

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        inputMode={inputMode}
        aria-required={required}
        aria-invalid={invalid}
        aria-describedby={invalid ? `${id}-error` : undefined}
        className={invalid ? errorClass : undefined}
        {...register(name)}
      />
      {invalid ? (
        <p id={`${id}-error`} role="alert" className="m-0 text-sm font-normal text-[#B42318]">
          {error}
        </p>
      ) : null}
    </div>
  )
}
