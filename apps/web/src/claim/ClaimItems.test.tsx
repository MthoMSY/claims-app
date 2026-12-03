import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ClaimItems } from './ClaimItems.tsx'
import type { ClaimItem } from './schema.ts'

function pdfFile() {
  return new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' })
}

async function openDialog() {
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  return screen.findByRole('dialog', { name: 'Add item' })
}

function fillRequired(dialog: HTMLElement, file: File = pdfFile()) {
  fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Taxi to client' } })
  fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '169.40' } })
  fireEvent.change(within(dialog).getByLabelText('VAT'), { target: { value: '25.00' } })
  fireEvent.change(within(dialog).getByLabelText('Attachment'), { target: { files: [file] } })
}

describe('ClaimItems', () => {
  it('shows No items yet and Add item', () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)

    expect(screen.getByText('No items yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('adds an item from the dialog', async () => {
    const seen: ClaimItem[][] = []
    render(
      <ClaimItems
        today="2026-12-02"
        project="Claims"
        onItemsChange={(items) => {
          seen.push(items)
        }}
      />,
    )
    const dialog = await openDialog()

    expect(within(dialog).getByLabelText('Date')).toHaveValue('2026-12-02')
    expect(within(dialog).getByRole('group', { name: 'More details' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Comments')).toHaveValue('Claims')
    fillRequired(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    const row = await screen.findByRole('listitem')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(row).toHaveTextContent('2026-12-02')
    expect(row).toHaveTextContent('Taxi to client')
    expect(row).toHaveTextContent('194.40')
    expect(row).toHaveTextContent('invoice.pdf')
    expect(screen.queryByText('No items yet.')).not.toBeInTheDocument()

    const saved = seen.at(-1)?.[0]
    expect(saved?.costCents).toBe(16940)
    expect(saved?.vatCents).toBe(2500)
    expect(saved?.totalCents).toBe(19440)
    expect(saved?.attachmentName).toBe('invoice.pdf')
    expect(saved?.ref).toBe('')
    expect(saved?.category).toBeUndefined()
    expect(saved?.chargeable).toBe('')
    expect(saved?.comments).toBe('Claims')
    expect(saved?.id).toEqual(expect.any(String))
    expect(row.textContent ?? '').not.toContain(saved?.id ?? 'missing-id')
  })

  it('keeps the dialog open when description is missing', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()

    fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '10.00' } })
    fireEvent.change(within(dialog).getByLabelText('VAT'), { target: { value: '0.00' } })
    fireEvent.change(within(dialog).getByLabelText('Attachment'), { target: { files: [pdfFile()] } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    const description = within(dialog).getByLabelText('Description')
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Description is required')
    expect(description).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByRole('dialog', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('keeps the dialog open when the attachment is empty', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()

    fillRequired(dialog, new File([], 'invoice.pdf', { type: 'application/pdf' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Choose a non-empty file')
    expect(screen.getByRole('dialog', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('keeps the dialog open when the attachment is a text file', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()

    fillRequired(dialog, new File(['hello'], 'notes.txt', { type: 'text/plain' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Use a pdf, jpg, or png file')
    expect(screen.getByRole('dialog', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('does not add an item when cancelled', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()

    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Taxi to client' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByText('No items yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('updates the read-only total when cost and VAT change', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()
    const cost = within(dialog).getByLabelText('Cost')
    const vat = within(dialog).getByLabelText('VAT')
    const total = within(dialog).getByLabelText('Total')

    expect(total).toHaveValue('')
    expect(total).toHaveAttribute('readonly')
    fireEvent.change(cost, { target: { value: '169.40' } })
    fireEvent.change(vat, { target: { value: '25' } })
    expect(total).toHaveValue('194.40')
    fireEvent.change(vat, { target: { value: '0' } })
    expect(total).toHaveValue('169.40')
  })

  it('stores the chosen category and the item total', async () => {
    const seen: ClaimItem[][] = []
    render(
      <ClaimItems
        today="2026-12-02"
        project="Claims"
        onItemsChange={(items) => {
          seen.push(items)
        }}
      />,
    )
    const dialog = await openDialog()

    fillRequired(dialog)
    fireEvent.change(within(dialog).getByLabelText('Category'), { target: { value: 'Travel SA' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await screen.findByRole('listitem')
    expect(seen.at(-1)?.[0]?.category).toEqual({ name: 'Travel SA', amountCents: 19440 })
  })
})
