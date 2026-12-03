import { useState } from 'react'
import { ClaimDetails } from './claim/ClaimDetails.tsx'
import { ClaimItems } from './claim/ClaimItems.tsx'

export function App() {
  const [project, setProject] = useState('')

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
          <ClaimDetails onProjectChange={setProject} />
        </div>
        <div className="bg-items">
          <div className="mx-auto w-full max-w-[52rem] px-6 py-12">
            <ClaimItems project={project} />
          </div>
        </div>
      </main>
    </div>
  )
}
