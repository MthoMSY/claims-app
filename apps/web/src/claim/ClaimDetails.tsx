import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { claimHeaderSchema, type ClaimHeader } from './schema.ts'

type ClaimDetailsProps = {
  today?: string
}

type HeaderFieldName = keyof ClaimHeader

type HeaderField = {
  id: string
  label: string
  name: HeaderFieldName
  type?: 'date'
  autoComplete?: string
  required: boolean
}

const fields: HeaderField[] = [
  { id: 'claim-name', label: 'Name', name: 'name', autoComplete: 'name', required: true },
  {
    id: 'claim-position',
    label: 'Position',
    name: 'position',
    autoComplete: 'organization-title',
    required: true,
  },
  { id: 'claim-project', label: 'Project', name: 'project', required: true },
  { id: 'claim-date', label: 'Date', name: 'date', type: 'date', required: true },
  { id: 'claim-reference', label: 'Reference', name: 'reference', required: false },
  { id: 'claim-line-manager', label: 'Line manager', name: 'lineManager', required: true },
]

function localCalendarDate(now: Date = new Date()): string {
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function HeaderInput({
  field,
  message,
  register,
}: {
  field: HeaderField
  message: string | undefined
  register: UseFormRegister<ClaimHeader>
}) {
  const errorId = `${field.id}-error`
  const invalid = message !== undefined

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={field.id}>{field.label}</Label>
      <Input
        id={field.id}
        type={field.type ?? 'text'}
        autoComplete={field.autoComplete}
        aria-required={field.required}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        className={invalid ? 'border-[#B42318] focus-visible:border-[#B42318]' : undefined}
        {...register(field.name)}
      />
      {invalid ? (
        <p id={errorId} role="alert" className="m-0 text-sm font-normal text-[#B42318]">
          {message}
        </p>
      ) : null}
    </div>
  )
}

export function ClaimDetails({ today = localCalendarDate() }: ClaimDetailsProps) {
  const {
    register,
    formState: { errors },
  } = useForm<ClaimHeader>({
    resolver: zodResolver(claimHeaderSchema),
    mode: 'all',
    defaultValues: {
      name: '',
      position: '',
      project: '',
      date: today,
      reference: '',
      lineManager: '',
    },
  })

  return (
    <form
      aria-labelledby="claim-details-heading"
      noValidate
      className="flex max-w-xl flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault()
      }}
    >
      <h2 id="claim-details-heading" className="m-0 text-2xl font-medium text-heading">
        Claim details
      </h2>
      {fields.map((field) => (
        <HeaderInput
          key={field.id}
          field={field}
          message={errors[field.name]?.message}
          register={register}
        />
      ))}
    </form>
  )
}
