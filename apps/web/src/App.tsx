import { useEffect, useState } from 'react'
import { ClaimDetails } from './claim/ClaimDetails.tsx'
import { ClaimItems, type ClaimListItem } from './claim/ClaimItems.tsx'
import { ClaimStatus } from './claim/ClaimStatus.tsx'
import { ExportExcel, type StoredExport } from './claim/ExportExcel.tsx'
import { buildStoredDraft, deserializeDraftItem, loadDraft, saveDraft } from './claim/draft-storage.ts'
import { localCalendarDate } from './claim/local-date.ts'
import type { LockedExport } from './claim/package-api.ts'
import { useProfileStore, waitForProfileHydration } from './claim/profile-store.ts'
import { blankClaimHeader, type ClaimHeader } from '@claims-app/schema'

type AppProps = {
  today?: string
}

export function App({ today = localCalendarDate() }: AppProps) {
  const setProfile = useProfileStore((state) => state.setProfile)
  const [ready, setReady] = useState(false)
  const [header, setHeader] = useState<ClaimHeader>(() => blankClaimHeader(today))
  const [items, setItems] = useState<ClaimListItem[]>([])
  const [storedExport, setStoredExport] = useState<StoredExport | null>(null)
  const [approval, setApproval] = useState<LockedExport | null>(null)

  useEffect(() => {
    let cancelled = false

    async function hydrate() {
      await waitForProfileHydration()
      await useProfileStore.persist.rehydrate()
      const draft = await loadDraft()
      if (cancelled) {
        return
      }

      const profile = useProfileStore.getState()
      setHeader({
        name: profile.name,
        position: profile.position,
        project: profile.project,
        lineManager: profile.lineManager,
        date: draft?.date ?? today,
        reference: draft?.reference ?? '',
      })
      setItems(draft === undefined ? [] : draft.items.map(deserializeDraftItem))
      setReady(true)
    }

    void hydrate()

    return () => {
      cancelled = true
    }
  }, [today])

  function clearExportAndApproval() {
    setStoredExport(null)
    setApproval(null)
  }

  function onExported(value: StoredExport) {
    setStoredExport(value)
    setApproval(null)
  }

  function onHeaderChange(values: ClaimHeader) {
    setHeader(values)
    clearExportAndApproval()
    setProfile({
      name: values.name,
      position: values.position,
      project: values.project,
      lineManager: values.lineManager,
    })
    void persistDraft(values, items)
  }

  function onItemsChange(next: ClaimListItem[]) {
    setItems(next)
    clearExportAndApproval()
    void persistDraft(header, next)
  }

  async function persistDraft(nextHeader: ClaimHeader, nextItems: ClaimListItem[]) {
    await saveDraft(await buildStoredDraft(nextHeader.date, nextHeader.reference, nextItems))
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen flex-col bg-page font-sans text-base font-light text-body">
        <header className="bg-charcoal">
          <div className="mx-auto flex h-16 max-w-[52rem] items-center px-6">
            <p className="text-lg font-medium text-white">Claims</p>
          </div>
        </header>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen flex-col bg-page font-sans text-base font-light text-body">
      <header className="bg-charcoal">
        <div className="mx-auto flex h-16 max-w-[52rem] items-center px-6">
          <p className="text-lg font-medium text-white">Claims</p>
        </div>
      </header>
      <div className="bg-title">
        <div className="mx-auto max-w-[52rem] px-6 py-12">
          <h1 className="m-0 text-4xl font-medium text-white">Claims</h1>
        </div>
      </div>
      <main className="flex flex-1 flex-col">
        <div className="mx-auto w-full max-w-[52rem] flex-1 px-6 py-12">
          <ClaimDetails today={today} defaultValues={header} onValuesChange={onHeaderChange} />
        </div>
        <div className="bg-items">
          <div className="mx-auto w-full max-w-[52rem] px-6 py-12">
            <ClaimItems
              today={today}
              project={header.project}
              initialItems={items}
              onItemsChange={onItemsChange}
            />
            <ClaimStatus
              claim={{
                name: header.name,
                position: header.position,
                project: header.project,
                date: header.date,
                lineManager: header.lineManager,
                items: items.map((item) => ({
                  description: item.description,
                  attachmentName: item.attachmentName,
                })),
              }}
            />
            <ExportExcel
              header={header}
              items={items}
              stored={storedExport}
              approval={approval}
              onExported={onExported}
              onExportFailed={clearExportAndApproval}
              onApprove={setApproval}
            />
          </div>
        </div>
      </main>
    </div>
  )
}
