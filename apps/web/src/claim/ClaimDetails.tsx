import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type UseFormRegister } from 'react-hook-form'
import { Input } from '@/components/ui/input.tsx'
import { Label } from '@/components/ui/label.tsx'
import { localCalendarDate } from './local-date.ts'
import { blankClaimHeader, claimHeaderSchema, type ClaimHeader } from '@claims-app/schema'

type ClaimDetailsProps = {
  today?: string
  defaultValues?: ClaimHeader
  onValuesChange?: (values: ClaimHeader) => void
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

function HeaderInput({
  field,
  message,
  register,
  onValueChange,
}: {
  field: HeaderField
  message: string | undefined
  register: UseFormRegister<ClaimHeader>
  onValueChange: (name: HeaderFieldName, value: string) => void
}) {
  const errorId = `${field.id}-error`
  const invalid = message !== undefined
  const registration = register(field.name)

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
        {...registration}
        onChange={(event) => {
          void registration.onChange(event)
          onValueChange(field.name, event.target.value)
        }}
      />
      {invalid ? (
        <p id={errorId} role="alert" className="m-0 text-sm font-normal text-[#B42318]">
          {message}
        </p>
      ) : null}
    </div>
  )
}

export function ClaimDetails({
  today = localCalendarDate(),
  defaultValues,
  onValuesChange,
}: ClaimDetailsProps) {
  const {
    register,
    getValues,
    formState: { errors },
  } = useForm<ClaimHeader>({
    resolver: zodResolver(claimHeaderSchema),
    mode: 'all',
    defaultValues: defaultValues ?? blankClaimHeader(today),
  })

  function publish(name: HeaderFieldName, value: string) {
    onValuesChange?.({ ...getValues(), [name]: value })
  }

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
          onValueChange={publish}
        />
      ))}
    </form>
  )
}
