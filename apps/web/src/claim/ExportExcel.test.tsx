import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from '../App.tsx'
import { buildTestXlsx } from './test-xlsx.ts'

function pdfFile() {
  return new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' })
}

async function renderReadyApp(today = '2026-12-02') {
  const view = render(<App today={today} />)
  await screen.findByRole('heading', { name: 'Claim details' })
  return view
}

async function fillCompleteClaim() {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } })
  fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'Engineer' } })
  fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'Claims' } })
  fireEvent.change(screen.getByLabelText('Line manager'), { target: { value: 'Grace Hopper' } })

  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add item' })
  fireEvent.change(within(dialog).getByLabelText('Description'), {
    target: { value: 'Taxi to client' },
  })
  fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '169.40' } })
  fireEvent.change(within(dialog).getByLabelText('VAT'), { target: { value: '25.00' } })
  fireEvent.change(within(dialog).getByLabelText('Attachment'), {
    target: { files: [pdfFile()] },
  })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
}

async function mockSuccessfulExport() {
  const bytes = await buildTestXlsx({
    B3: 'Ada Lovelace',
    B4: 'Engineer',
    B5: 'Claims',
    B6: 46028,
    B7: '',
    C32: 'Grace Hopper',
    C11: 'Taxi to client',
    B11: 46028,
    D11: 169.4,
    E11: 25,
    F11: 194.4,
    D30: 169.4,
    E30: 25,
    F30: 194.4,
  })

  return vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(Uint8Array.from(bytes), {
      status: 200,
      headers: {
        'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'content-disposition': 'attachment; filename="Expense_Claim_Ada_Lovelace_2026-12.xlsx"',
      },
    }),
  )
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Export Excel', () => {
  it('does not enable export when the claim is incomplete', async () => {
    await renderReadyApp()

    const exportButton = screen.getByRole('button', { name: 'Export Excel' })
    expect(exportButton).toBeDisabled()
    expect(screen.queryByRole('region', { name: 'Export preview' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate Claim' })).not.toBeInTheDocument()
  })

  it('exports and shows a preview grid from returned xlsx bytes', async () => {
    const fetchMock = await mockSuccessfulExport()
    await renderReadyApp()
    await fillCompleteClaim()

    const exportButton = screen.getByRole('button', { name: 'Export Excel' })
    expect(exportButton).toBeEnabled()
    fireEvent.click(exportButton)

    const preview = await screen.findByRole('region', { name: 'Export preview' })
    expect(preview).toHaveTextContent('Ada Lovelace')
    expect(preview).toHaveTextContent('Taxi to client')
    expect(preview).toHaveTextContent('169.40')
    expect(preview).toHaveTextContent('25.00')
    expect(preview).toHaveTextContent('194.40')
    expect(
      screen.getByRole('button', { name: 'Download Expense_Claim_Ada_Lovelace_2026-12.xlsx' }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/export',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate Claim' })).not.toBeInTheDocument()
  })

  it('clears the preview when the claim is edited after export', async () => {
    await mockSuccessfulExport()
    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))
    await screen.findByRole('region', { name: 'Export preview' })

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace Edited' } })

    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Export preview' })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('button', { name: /Download / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('keeps the form and shows no preview when export fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Total must equal cost plus VAT' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      }),
    )

    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Total must equal cost plus VAT')
    expect(screen.queryByRole('region', { name: 'Export preview' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Claim details' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export Excel' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('does not show Generate Claim before approve', async () => {
    await mockSuccessfulExport()
    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))
    await screen.findByRole('region', { name: 'Export preview' })

    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Generate Claim' })).not.toBeInTheDocument()
  })

  it('shows Generate Claim after approve', async () => {
    await mockSuccessfulExport()
    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))
    await screen.findByRole('region', { name: 'Export preview' })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    expect(screen.getByRole('button', { name: 'Generate Claim' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
  })

  it('generate claim posts the locked workbook bytes', async () => {
    const exportBytes = await buildTestXlsx({
      B3: 'Ada Lovelace',
      B4: 'Engineer',
      B5: 'Claims',
      B6: 46028,
      B7: '',
      C32: 'Grace Hopper',
      C11: 'Taxi to client',
      B11: 46028,
      D11: 169.4,
      E11: 25,
      F11: 194.4,
      D30: 169.4,
      E30: 25,
      F30: 194.4,
    })
    const zipBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x01])
    const createObjectURL = vi.fn(() => 'blob:claim-zip')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    })

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof Request
            ? input.url
            : input.href
      if (url.endsWith('/export') || url === '/export') {
        return new Response(Uint8Array.from(exportBytes), {
          status: 200,
          headers: {
            'content-type':
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'content-disposition':
              'attachment; filename="Expense_Claim_Ada_Lovelace_2026-12.xlsx"',
          },
        })
      }
      if (url.endsWith('/package') || url === '/package') {
        const body = init?.body
        expect(body).toBeInstanceOf(FormData)
        const form = body as FormData
        const claimJson = form.get('claim')
        expect(typeof claimJson).toBe('string')
        const workbook = form.get('workbook')
        expect(workbook).toBeInstanceOf(File)
        const workbookBytes = new Uint8Array(await (workbook as File).arrayBuffer())
        expect(workbookBytes).toEqual(Uint8Array.from(exportBytes))
        return new Response(zipBytes, {
          status: 200,
          headers: {
            'content-type': 'application/zip',
            'content-disposition':
              'attachment; filename="Expense_Claim_Ada_Lovelace_2026-12.zip"',
          },
        })
      }
      throw new Error(`Unexpected fetch: ${url}`)
    })

    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))
    await screen.findByRole('region', { name: 'Export preview' })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    fireEvent.click(screen.getByRole('button', { name: 'Generate Claim' }))

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/package',
        expect.objectContaining({ method: 'POST' }),
      )
    })
    await waitFor(() => {
      expect(createObjectURL).toHaveBeenCalled()
    })
  })

  it('clears approval and hides Generate Claim when the claim is edited', async () => {
    await mockSuccessfulExport()
    await renderReadyApp()
    await fillCompleteClaim()

    fireEvent.click(screen.getByRole('button', { name: 'Export Excel' }))
    await screen.findByRole('region', { name: 'Export preview' })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))
    expect(screen.getByRole('button', { name: 'Generate Claim' })).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace Edited' } })

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Generate Claim' })).not.toBeInTheDocument()
    })
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Export preview' })).not.toBeInTheDocument()
  })
})
