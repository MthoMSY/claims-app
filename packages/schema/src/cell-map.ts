export const claimCellMap = {
  name: 'B3',
  position: 'B4',
  project: 'B5',
  date: 'B6',
  reference: 'B7',
  lineManager: 'C32',
  items: {
    startRow: 11,
    endRow: 29,
    columns: {
      ref: 'A',
      date: 'B',
      description: 'C',
      cost: 'D',
      vat: 'E',
      total: 'F',
      categories: {
        'Travel SA': 'G',
        'Travel overseas': 'H',
        Subsistence: 'I',
        Accommodation: 'J',
        'Business Entertainment': 'K',
        Stationery: 'L',
        Telephone: 'M',
        Other: 'N',
      },
      chargeable: 'O',
      project: 'P',
      costingMonth: 'Q',
      comments: 'R',
    },
  },
} as const

export type ClaimCellMap = typeof claimCellMap
