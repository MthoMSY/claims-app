import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App.tsx'

describe('App', () => {
  it('renders the claims shell without a form', () => {
    const { container } = render(<App />)
    const header = screen.getByRole('banner')

    expect(header).toHaveTextContent('Claims')
    expect(header.querySelector('h1')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Claims' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading')).toHaveLength(1)
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })
})
