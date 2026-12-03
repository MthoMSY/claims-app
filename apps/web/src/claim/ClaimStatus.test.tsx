import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '../App.tsx'

function pdfFile() {
  return new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' })
}

function expectNoClaimActions() {
  expect(screen.queryByRole('button', { name: /export|approve|generate claim/i })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /export|approve|generate claim/i })).not.toBeInTheDocument()
}

async function addValidItem() {
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add item' })
  fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Taxi to client' } })
  fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '169.40' } })
  fireEvent.change(within(dialog).getByLabelText('VAT'), { target: { value: '25.00' } })
  fireEvent.change(within(dialog).getByLabelText('Attachment'), { target: { files: [pdfFile()] } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
}

async function renderReadyApp(today = '2026-12-02') {
  const view = render(<App today={today} />)
  await screen.findByRole('heading', { name: 'Claim details' })
  return view
}

describe('ClaimStatus', () => {
  it('shows the gaps on an empty claim', async () => {
    await renderReadyApp()
    const status = screen.getByRole('region', { name: 'Claim status' })

    expect(status).toHaveTextContent('Name is empty.')
    expect(status).toHaveTextContent('Position is empty.')
    expect(status).toHaveTextContent('Project is empty.')
    expect(status).toHaveTextContent('Line manager is empty.')
    expect(status).toHaveTextContent('No items have been added.')
    expect(status).not.toHaveTextContent('Date is empty.')
    expect(status).not.toHaveTextContent('The claim is complete.')
  })

  it('shows a complete claim after a valid item', async () => {
    await renderReadyApp()

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } })
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'Engineer' } })
    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'Claims' } })
    fireEvent.change(screen.getByLabelText('Line manager'), { target: { value: 'Grace Hopper' } })
    await addValidItem()

    const status = screen.getByRole('region', { name: 'Claim status' })
    expect(status).toHaveTextContent('The claim is complete. 1 item.')
    expect(status).not.toHaveTextContent('is empty.')
    expect(status).not.toHaveTextContent('No items have been added.')
    expectNoClaimActions()
  })

  it('does not offer export', async () => {
    await renderReadyApp()

    expectNoClaimActions()
    expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate Claim' })).not.toBeInTheDocument()
  })
})
