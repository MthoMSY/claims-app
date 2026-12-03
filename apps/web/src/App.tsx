import { useState } from 'react'
import { ClaimDetails } from './claim/ClaimDetails.tsx'
import { ClaimItems, type ClaimListItem } from './claim/ClaimItems.tsx'
import { ClaimStatus } from './claim/ClaimStatus.tsx'
import { localCalendarDate } from './claim/local-date.ts'
import { blankClaimHeader, type ClaimHeader } from '@claims-app/schema'

export function App() {
  const [header, setHeader] = useState<ClaimHeader>(() => blankClaimHeader(localCalendarDate()))
  const [items, setItems] = useState<ClaimListItem[]>([])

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
          <ClaimDetails onValuesChange={setHeader} />
        </div>
        <div className="bg-items">
          <div className="mx-auto w-full max-w-[52rem] px-6 py-12">
            <ClaimItems project={header.project} onItemsChange={setItems} />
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
          </div>
        </div>
      </main>
    </div>
  )
}
