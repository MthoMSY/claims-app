const REQUIRED_HEADER = [
  ['name', 'Name'],
  ['position', 'Position'],
  ['project', 'Project'],
  ['date', 'Date'],
  ['lineManager', 'Line manager'],
] as const

export type ClaimStatusItem = {
  description: string
  attachmentName: string
}

export type ClaimStatusValues = {
  name: string
  position: string
  project: string
  date: string
  lineManager: string
  items: ClaimStatusItem[]
}

function blank(value: string): boolean {
  return value.trim() === ''
}

export function claimStatus(claim: ClaimStatusValues): string[] {
  const messages: string[] = []

  for (const [key, label] of REQUIRED_HEADER) {
    if (blank(claim[key])) {
      messages.push(`${label} is empty.`)
    }
  }

  if (claim.items.length === 0) {
    messages.push('No items have been added.')
    return messages
  }

  for (let index = 0; index < claim.items.length; index += 1) {
    const item = claim.items[index]
    if (item === undefined || !blank(item.attachmentName)) {
      continue
    }

    const description = item.description.trim()
    messages.push(
      description === ''
        ? `Item ${index + 1} has no attachment.`
        : `${description} has no attachment.`,
    )
  }

  if (messages.length === 0) {
    const count = claim.items.length
    const noun = count === 1 ? 'item' : 'items'
    messages.push(`The claim is complete. ${String(count)} ${noun}.`)
  }

  return messages
}
