import 'fake-indexeddb/auto'
import { cleanup } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { clearDraft } from '../claim/draft-storage.ts'
import { PROFILE_STORAGE_KEY, useProfileStore } from '../claim/profile-store.ts'

afterEach(async () => {
  cleanup()
  localStorage.removeItem(PROFILE_STORAGE_KEY)
  useProfileStore.setState({
    name: '',
    position: '',
    project: '',
    lineManager: '',
  })
  await clearDraft()
})
