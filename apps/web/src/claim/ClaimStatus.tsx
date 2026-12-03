import { claimStatus, type ClaimStatusValues } from './status.ts'

export function ClaimStatus({ claim }: { claim: ClaimStatusValues }) {
  const messages = claimStatus(claim)

  return (
    <section aria-labelledby="claim-status-heading" className="mt-10 flex max-w-xl flex-col gap-3">
      <h2 id="claim-status-heading" className="m-0 text-2xl font-medium text-heading">
        Claim status
      </h2>
      <div className="flex flex-col gap-1">
        {messages.map((message, index) => (
          <p key={index} className="m-0">
            {message}
          </p>
        ))}
      </div>
    </section>
  )
}
