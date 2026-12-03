import { describe, expect, it } from 'vitest'
import { claimStatus, type ClaimStatusValues } from './status.ts'

const filledHeader = {
  name: 'Ada Lovelace',
  position: 'Engineer',
  project: 'Claims',
  date: '2026-12-02',
  lineManager: 'Grace Hopper',
}

function claim(items: ClaimStatusValues['items'], header: Partial<ClaimStatusValues> = {}): ClaimStatusValues {
  return {
    ...filledHeader,
    ...header,
    items,
  }
}

describe('claimStatus', () => {
  it('lists missing header fields', () => {
    expect(
      claimStatus(
        claim([{ description: 'Taxi', attachmentName: 'slip.pdf' }], {
          name: '  ',
          position: '',
          project: '',
          date: '',
          lineManager: '',
        }),
      ),
    ).toEqual([
      'Name is empty.',
      'Position is empty.',
      'Project is empty.',
      'Date is empty.',
      'Line manager is empty.',
    ])
  })

  it('lists an empty item list', () => {
    expect(claimStatus(claim([]))).toEqual(['No items have been added.'])
  })

  it('reports a complete claim', () => {
    expect(claimStatus(claim([{ description: 'Taxi', attachmentName: 'slip.pdf' }]))).toEqual([
      'The claim is complete. 1 item.',
    ])
  })

  it('lists an item with no attachment', () => {
    expect(
      claimStatus(
        claim([
          { description: 'Taxi to client', attachmentName: '' },
          { description: 'Hotel', attachmentName: 'hotel.pdf' },
          { description: '   ', attachmentName: '  ' },
        ]),
      ),
    ).toEqual(['Taxi to client has no attachment.', 'Item 3 has no attachment.'])
  })
})
