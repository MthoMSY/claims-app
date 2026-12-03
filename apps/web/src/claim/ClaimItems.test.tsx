import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ClaimItems, type ClaimListItem } from './ClaimItems.tsx'
import type { ClaimItem } from '@claims-app/schema'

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

async function saveItem(description = 'Taxi to client', file: File = pdfFile()) {
  const dialog = await openDialog()
  fillRequired(dialog, file)
  fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: description } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
}

describe('ClaimItems', () => {
  it('shows No items yet and Add item', () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)

    expect(screen.getByText('No items yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('uses a native date input in the dialog so the theme can right-align the calendar icon', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    const dialog = await openDialog()
    const date = within(dialog).getByLabelText('Date')

    expect(date).toHaveAttribute('type', 'date')
    expect(date).toHaveAttribute('data-slot', 'input')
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

  it('edits an item in the dialog', async () => {
    const seen: ClaimListItem[][] = []
    render(
      <ClaimItems
        today="2026-12-02"
        project="Claims"
        onItemsChange={(items) => {
          seen.push(items)
        }}
      />,
    )
    await saveItem('Taxi to client')
    await saveItem('Hotel')
    const originalId = seen[0]?.[0]?.id
    const hotelId = seen[1]?.[1]?.id

    fireEvent.click(within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit item' })

    expect(within(dialog).getByLabelText('Description')).toHaveValue('Taxi to client')
    expect(within(dialog).getByLabelText('Cost')).toHaveValue('169.40')
    expect(within(dialog).getByLabelText('VAT')).toHaveValue('25.00')
    expect(within(dialog).getByLabelText('Total')).toHaveValue('194.40')
    expect(within(dialog).getByLabelText('Date')).toHaveValue('2026-12-02')
    expect(within(dialog).getByLabelText('Comments')).toHaveValue('Claims')
    expect(within(dialog).getByText('invoice.pdf')).toBeInTheDocument()

    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Train to client' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('Train to client')
    expect(rows[0]).not.toHaveTextContent('Taxi to client')
    expect(rows[1]).toHaveTextContent('Hotel')
    expect(rows[1]).toHaveTextContent('invoice.pdf')

    const saved = seen.at(-1)
    expect(saved?.[0]?.id).toBe(originalId)
    expect(saved?.[0]?.description).toBe('Train to client')
    expect(saved?.[0]?.attachment.name).toBe('invoice.pdf')
    expect(saved?.[1]?.id).toBe(hotelId)
    expect(saved?.[1]?.description).toBe('Hotel')
  })

  it('does not change an item when edit is cancelled', async () => {
    const seen: ClaimListItem[][] = []
    render(
      <ClaimItems
        today="2026-12-02"
        project="Claims"
        onItemsChange={(items) => {
          seen.push(items)
        }}
      />,
    )
    await saveItem()
    const original = seen.at(-1)?.[0]

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit item' })
    fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Changed in the dialog' } })
    fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '10.00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const row = screen.getByRole('listitem')
    expect(row).toHaveTextContent('Taxi to client')
    expect(row).toHaveTextContent('194.40')
    expect(row).not.toHaveTextContent('Changed in the dialog')
    expect(seen).toHaveLength(1)
    expect(seen[0]?.[0]).toBe(original)
  })

  it('duplicates an item and its attachment', async () => {
    const seen: ClaimListItem[][] = []
    const file = pdfFile()
    render(
      <ClaimItems
        today="2026-12-02"
        project="Claims"
        onItemsChange={(items) => {
          seen.push(items)
        }}
      />,
    )
    await saveItem('Taxi to client', file)

    fireEvent.click(screen.getByRole('button', { name: 'Duplicate' }))

    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(2)
    for (const row of rows) {
      expect(row).toHaveTextContent('Taxi to client')
      expect(row).toHaveTextContent('194.40')
      expect(row).toHaveTextContent('invoice.pdf')
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    const items = seen.at(-1)
    expect(items).toHaveLength(2)
    expect(items?.[1]?.id).not.toBe(items?.[0]?.id)
    expect(items?.[1]).toMatchObject({
      date: '2026-12-02',
      description: 'Taxi to client',
      costCents: 16940,
      vatCents: 2500,
      totalCents: 19440,
      attachmentName: 'invoice.pdf',
      comments: 'Claims',
      ref: '',
      chargeable: '',
    })
    expect(items?.[0]?.attachment).toBe(file)
    expect(items?.[1]?.attachment).toBeInstanceOf(File)
    expect(items?.[1]?.attachment).not.toBe(file)
    expect(items?.[1]?.attachment.name).toBe('invoice.pdf')
    expect(items?.[1]?.attachment.size).toBe(file.size)
    expect(items?.[1]?.attachment.type).toBe(file.type)
  })

  it('removes an item and can return to the empty list', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    await saveItem('Taxi to client')
    await saveItem('Hotel')

    fireEvent.click(within(screen.getAllByRole('listitem')[0]).getByRole('button', { name: 'Remove' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const remaining = screen.getAllByRole('listitem')
    expect(remaining).toHaveLength(1)
    expect(remaining[0]).toHaveTextContent('Hotel')
    expect(screen.queryByText('No items yet.')).not.toBeInTheDocument()

    fireEvent.click(within(remaining[0]).getByRole('button', { name: 'Remove' }))

    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByText('No items yet.')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the edit dialog open when the replacement file is not allowed', async () => {
    render(<ClaimItems today="2026-12-02" project="Claims" />)
    await saveItem()

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
    const dialog = await screen.findByRole('dialog', { name: 'Edit item' })
    fireEvent.change(within(dialog).getByLabelText('Attachment'), {
      target: { files: [new File(['hello'], 'notes.txt', { type: 'text/plain' })] },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Use a pdf, jpg, or png file')
    expect(screen.getByRole('dialog', { name: 'Edit item' })).toBeInTheDocument()
    const row = screen.getByRole('listitem', { hidden: true })
    expect(row).toHaveTextContent('Taxi to client')
    expect(row).toHaveTextContent('invoice.pdf')
  })
})
