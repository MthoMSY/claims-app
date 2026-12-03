import {
  attachmentZipName,
  packageBaseName,
  verifyWorkbookAgainstChunk,
  type ClaimPackageInput,
} from '@claims-app/generator'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Page } from '@playwright/test'
import { unzipSync } from 'fflate'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..')
export const RECEIPT_PATH = join(repoRoot, 'fixtures/mtho_01/01_receipt.pdf')
export const CLAIM_DATE = '2026-12-02'

export const claimValues = {
  name: 'Ada Lovelace',
  position: 'Engineer',
  project: 'Claims',
  lineManager: 'Grace Hopper',
  reference: 'REF-E2E',
  description: 'Taxi to client',
  cost: '169.40',
  vat: '25.00',
} as const

export function receiptBytes(): Uint8Array {
  return new Uint8Array(readFileSync(RECEIPT_PATH))
}

export function sha256(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex')
}

export async function waitForClaimForm(page: Page): Promise<void> {
  await page.getByRole('heading', { name: 'Claim details' }).waitFor()
}

export async function fillClaimDetails(page: Page): Promise<void> {
  await page.getByLabel('Name').fill(claimValues.name)
  await page.getByLabel('Position').fill(claimValues.position)
  await page.getByLabel('Project').fill(claimValues.project)
  await page.getByLabel('Date').fill(CLAIM_DATE)
  await page.getByLabel('Reference').fill(claimValues.reference)
  await page.getByLabel('Line manager').fill(claimValues.lineManager)
}

export async function addItemWithAttachment(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Add item' }).click()
  const dialog = page.getByRole('dialog', { name: 'Add item' })
  await dialog.waitFor()
  await dialog.getByLabel('Date').fill(CLAIM_DATE)
  await dialog.getByLabel('Description').fill(claimValues.description)
  await dialog.getByLabel('Cost', { exact: true }).fill(claimValues.cost)
  await dialog.getByLabel('VAT', { exact: true }).fill(claimValues.vat)
  await dialog.getByLabel('Attachment').setInputFiles(RECEIPT_PATH)
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('listitem')).toContainText(claimValues.description)
}

export async function waitForDraftPersisted(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      return page.evaluate(() => localStorage.getItem('claims-profile'))
    })
    .toContain(claimValues.name)

  await expect
    .poll(async () => {
      return page.evaluate(() => {
        return new Promise<boolean>((resolve, reject) => {
          const open = indexedDB.open('keyval-store')
          open.onerror = () => {
            reject(open.error ?? new Error('indexedDB open failed'))
          }
          open.onsuccess = () => {
            const db = open.result
            if (!db.objectStoreNames.contains('keyval')) {
              resolve(false)
              return
            }
            const tx = db.transaction('keyval', 'readonly')
            const store = tx.objectStore('keyval')
            const getReq = store.get('claims-draft')
            getReq.onerror = () => {
              reject(getReq.error ?? new Error('indexedDB get failed'))
            }
            getReq.onsuccess = () => {
              const draft = getReq.result as { items?: unknown[] } | undefined
              resolve(Array.isArray(draft?.items) && draft.items.length === 1)
            }
          }
        })
      })
    })
    .toBe(true)
}

export function expectedClaimSnapshot(): ClaimPackageInput {
  return {
    name: claimValues.name,
    position: claimValues.position,
    project: claimValues.project,
    date: CLAIM_DATE,
    reference: claimValues.reference,
    lineManager: claimValues.lineManager,
    items: [
      {
        id: 'item',
        date: CLAIM_DATE,
        description: claimValues.description,
        costCents: 16940,
        vatCents: 2500,
        totalCents: 19440,
        fileId: 'item',
        attachmentName: '01_receipt.pdf',
        ref: '',
        chargeable: '',
        project: '',
        costingMonth: '',
        comments: claimValues.project,
      },
    ],
  }
}

export function expectedZipNames(): { workbook: string; attachment: string } {
  const claim = expectedClaimSnapshot()
  const workbook = `${packageBaseName(claim.name, claim.date)}.xlsx`
  const attachment = `attachments/${attachmentZipName({
    index: 1,
    date: CLAIM_DATE,
    description: claimValues.description,
    originalName: '01_receipt.pdf',
    used: new Set(),
  })}`
  return { workbook, attachment }
}

export async function assertZipMatchesUpload(
  zipBytes: Uint8Array,
  uploaded: Uint8Array,
): Promise<void> {
  const entries = unzipSync(zipBytes)
  const { workbook, attachment } = expectedZipNames()
  expect(Object.keys(entries).sort()).toEqual([attachment, workbook].sort())

  const workbookBytes = entries[workbook]
  expect(workbookBytes).toBeDefined()
  const claim = expectedClaimSnapshot()
  const verified = await verifyWorkbookAgainstChunk(workbookBytes!, claim, claim.items)
  expect(verified).toEqual({ ok: true })

  const attachmentBytes = entries[attachment]
  expect(attachmentBytes).toBeDefined()
  expect(sha256(attachmentBytes!)).toBe(sha256(uploaded))
}
