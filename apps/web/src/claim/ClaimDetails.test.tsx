import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ClaimDetails } from './ClaimDetails.tsx'

const labels = ['Name', 'Position', 'Project', 'Date', 'Reference', 'Line manager'] as const

describe('ClaimDetails', () => {
  it('shows the six claim detail fields in order', () => {
    render(<ClaimDetails today="2026-12-02" />)

    expect(screen.getByRole('heading', { name: 'Claim details' })).toBeInTheDocument()
    const fields = labels.map((label) => screen.getByLabelText(label))
    for (let index = 1; index < fields.length; index += 1) {
      const previous = fields[index - 1]
      const current = fields[index]
      expect(previous).toBeDefined()
      expect(current).toBeDefined()
      if (previous === undefined || current === undefined) {
        continue
      }
      expect(previous.compareDocumentPosition(current) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('defaults the claim date to the given today', () => {
    render(<ClaimDetails today="2026-12-02" />)

    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-02')
  })

  it('uses a native date input so the theme can right-align the calendar icon', () => {
    render(<ClaimDetails today="2026-12-02" />)
    const date = screen.getByLabelText('Date')

    expect(date).toHaveAttribute('type', 'date')
    expect(date).toHaveAttribute('data-slot', 'input')
  })

  it('shows an error when name is left empty', async () => {
    render(<ClaimDetails today="2026-12-02" />)
    const name = screen.getByLabelText('Name')

    fireEvent.blur(name)

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required')
    expect(name).toHaveAccessibleDescription('Name is required')
    expect(name).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows an error when name is cleared after it had a value', async () => {
    render(<ClaimDetails today="2026-12-02" />)
    const name = screen.getByLabelText('Name')

    fireEvent.change(name, { target: { value: 'Ada' } })
    fireEvent.change(name, { target: { value: '' } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required')
  })

  it('shows an error when position, project, or line manager is left empty', async () => {
    render(<ClaimDetails today="2026-12-02" />)

    for (const label of ['Position', 'Project', 'Line manager'] as const) {
      fireEvent.blur(screen.getByLabelText(label))
    }

    expect(await screen.findByText('Position is required')).toBeInTheDocument()
    expect(screen.getByText('Project is required')).toBeInTheDocument()
    expect(screen.getByText('Line manager is required')).toBeInTheDocument()
  })

  it('shows an error when date is cleared', async () => {
    render(<ClaimDetails today="2026-12-02" />)
    const date = screen.getByLabelText('Date')

    fireEvent.change(date, { target: { value: '' } })

    expect(await screen.findByText('Date is required')).toBeInTheDocument()
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(date).toHaveAccessibleDescription('Date is required')
  })

  it('shows no error for an empty reference', async () => {
    render(<ClaimDetails today="2026-12-02" />)
    const reference = screen.getByLabelText('Reference')

    fireEvent.blur(screen.getByLabelText('Name'))
    fireEvent.blur(reference)

    expect(await screen.findByRole('alert')).toHaveTextContent('Name is required')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(reference).toHaveAttribute('aria-invalid', 'false')
  })
})
