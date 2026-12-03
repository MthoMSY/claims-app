import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '../App.tsx'
import { loadDraft } from './draft-storage.ts'
import { emptyProfile, PROFILE_STORAGE_KEY, useProfileStore } from './profile-store.ts'

async function simulateBrowserReload() {
  const storedProfile = localStorage.getItem(PROFILE_STORAGE_KEY)
  useProfileStore.setState({ ...emptyProfile })
  if (storedProfile === null) {
    localStorage.removeItem(PROFILE_STORAGE_KEY)
  } else {
    localStorage.setItem(PROFILE_STORAGE_KEY, storedProfile)
  }
  await useProfileStore.persist.rehydrate()
}

async function renderReadyApp(today = '2026-12-02') {
  const view = render(<App today={today} />)
  await screen.findByRole('heading', { name: 'Claim details' })
  return view
}

function pdfFile(contents = '%PDF-1.4 invoice') {
  return new File([contents], 'invoice.pdf', { type: 'application/pdf' })
}

async function addItemWithAttachment(file: File = pdfFile()) {
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }))
  const dialog = await screen.findByRole('dialog', { name: 'Add item' })
  fireEvent.change(within(dialog).getByLabelText('Description'), { target: { value: 'Taxi to client' } })
  fireEvent.change(within(dialog).getByLabelText('Cost'), { target: { value: '169.40' } })
  fireEvent.change(within(dialog).getByLabelText('VAT'), { target: { value: '25.00' } })
  fireEvent.change(within(dialog).getByLabelText('Attachment'), { target: { files: [file] } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
}

describe('persistence', () => {
  it('restores profile fields from localStorage after reload', async () => {
    const { unmount } = await renderReadyApp()

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mtho' } })
    fireEvent.change(screen.getByLabelText('Position'), { target: { value: 'Consultant' } })
    fireEvent.change(screen.getByLabelText('Project'), { target: { value: 'Claims' } })
    fireEvent.change(screen.getByLabelText('Line manager'), { target: { value: 'Alex' } })

    await waitFor(() => {
      expect(localStorage.getItem('claims-profile')).toContain('Mtho')
    })

    unmount()
    await simulateBrowserReload()
    await renderReadyApp()

    expect(screen.getByLabelText('Name')).toHaveValue('Mtho')
    expect(screen.getByLabelText('Position')).toHaveValue('Consultant')
    expect(screen.getByLabelText('Project')).toHaveValue('Claims')
    expect(screen.getByLabelText('Line manager')).toHaveValue('Alex')
  })

  it('restores draft items and attachment names from IndexedDB after reload', async () => {
    const original = pdfFile('unique-attachment-bytes')
    const { unmount } = await renderReadyApp()

    fireEvent.change(screen.getByLabelText('Reference'), { target: { value: 'REF-9' } })
    await addItemWithAttachment(original)

    await waitFor(async () => {
      const draft = await loadDraft()
      expect(draft?.items).toHaveLength(1)
      expect(draft?.reference).toBe('REF-9')
    })

    unmount()
    await simulateBrowserReload()
    await renderReadyApp()

    const row = await screen.findByRole('listitem')
    expect(row).toHaveTextContent('Taxi to client')
    expect(row).toHaveTextContent('invoice.pdf')
    expect(screen.getByLabelText('Reference')).toHaveValue('REF-9')

    const draft = await loadDraft()
    const restoredBytes = draft?.items[0]?.attachment.bytes
    expect(restoredBytes).toBeDefined()
    expect(new TextDecoder().decode(restoredBytes)).toBe('unique-attachment-bytes')
  })

  it('starts with empty profile fields when storage is empty', async () => {
    await renderReadyApp()

    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Position')).toHaveValue('')
    expect(screen.getByLabelText('Project')).toHaveValue('')
    expect(screen.getByLabelText('Line manager')).toHaveValue('')
    expect(screen.getByLabelText('Date')).toHaveValue('2026-12-02')
    expect(screen.getByLabelText('Reference')).toHaveValue('')
    expect(screen.getByText('No items yet.')).toBeInTheDocument()
  })
})
