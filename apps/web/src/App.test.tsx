import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App.tsx'

describe('App', () => {
  it('renders the Claims heading', () => {
    const { container } = render(<App />)
    const header = screen.getByRole('banner')

    expect(header).toHaveTextContent('Claims')
    expect(header.querySelector('h1')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Claims' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Claim details' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Claim details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Items' })).toBeInTheDocument()
    expect(screen.getByText('No items yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add item' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })

  it('defaults a new item comment to the claim project', async () => {
    render(<App />)

    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'Alpha' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }))

    const dialog = await screen.findByRole('dialog', { name: 'Add item' })
    expect(within(dialog).getByLabelText('Comments')).toHaveValue('Alpha')
  })
})
