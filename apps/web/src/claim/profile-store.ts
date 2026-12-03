import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ClaimProfile = {
  name: string
  position: string
  project: string
  lineManager: string
}

type ProfileState = ClaimProfile & {
  setProfile: (partial: Partial<ClaimProfile>) => void
}

export const emptyProfile: ClaimProfile = {
  name: '',
  position: '',
  project: '',
  lineManager: '',
}

export const PROFILE_STORAGE_KEY = 'claims-profile'

export const useProfileStore = create<ProfileState>()(
  persist(
    (set) => ({
      ...emptyProfile,
      setProfile: (partial) => set(partial),
    }),
    { name: PROFILE_STORAGE_KEY },
  ),
)

export function waitForProfileHydration(): Promise<void> {
  const api = useProfileStore.persist
  if (api.hasHydrated()) {
    return Promise.resolve()
  }

  return new Promise((resolve) => {
    const unsub = api.onFinishHydration(() => {
      unsub()
      resolve()
    })
  })
}
