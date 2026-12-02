import { render, screen } from '@testing-library/react'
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
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(container.querySelector('img')).toBeNull()
  })
})
