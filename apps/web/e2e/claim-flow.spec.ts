import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import {
  addItemWithAttachment,
  assertZipMatchesUpload,
  claimValues,
  fillClaimDetails,
  receiptBytes,
  waitForClaimForm,
  waitForDraftPersisted,
} from './helpers.ts'

test.describe('claim form e2e', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await waitForClaimForm(page)
  })

  test(
    'fills the form, exports, approves, and downloads a claim zip',
    { tag: '@smoke' },
    async ({ page }) => {
      await fillClaimDetails(page)
      await addItemWithAttachment(page)
      await expect(page.getByText(/The claim is complete/)).toBeVisible()

      await page.getByRole('button', { name: 'Export Excel' }).click()
      await expect(page.getByRole('region', { name: 'Export preview' })).toBeVisible()
      await expect(page.getByRole('region', { name: 'Export preview' })).toContainText(
        claimValues.name,
      )
      await expect(page.getByRole('button', { name: 'Approve' })).toBeVisible()

      await page.getByRole('button', { name: 'Approve' }).click()
      await expect(page.getByRole('button', { name: 'Generate Claim' })).toBeVisible()

      const downloadPromise = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Generate Claim' }).click()
      const download = await downloadPromise
      expect(download.suggestedFilename()).toMatch(/\.zip$/i)

      const downloadPath = await download.path()
      expect(downloadPath).toBeTruthy()
      const zipBytes = new Uint8Array(readFileSync(downloadPath!))
      await assertZipMatchesUpload(zipBytes, receiptBytes())
    },
  )

  test('zip attachments match the uploaded bytes', async ({ page }) => {
    await fillClaimDetails(page)
    await addItemWithAttachment(page)

    await page.getByRole('button', { name: 'Export Excel' }).click()
    await expect(page.getByRole('region', { name: 'Export preview' })).toBeVisible()
    await page.getByRole('button', { name: 'Approve' }).click()

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Generate Claim' }).click()
    const download = await downloadPromise
    const downloadPath = await download.path()
    expect(downloadPath).toBeTruthy()
    const zipBytes = new Uint8Array(readFileSync(downloadPath!))
    await assertZipMatchesUpload(zipBytes, receiptBytes())
  })

  test('reloading restores profile and draft items', async ({ page }) => {
    await fillClaimDetails(page)
    await addItemWithAttachment(page)
    await waitForDraftPersisted(page)

    await page.reload()
    await waitForClaimForm(page)

    await expect(page.getByLabel('Name')).toHaveValue(claimValues.name)
    await expect(page.getByLabel('Position')).toHaveValue(claimValues.position)
    await expect(page.getByLabel('Project')).toHaveValue(claimValues.project)
    await expect(page.getByLabel('Line manager')).toHaveValue(claimValues.lineManager)
    await expect(page.getByLabel('Reference')).toHaveValue(claimValues.reference)

    const row = page.getByRole('listitem')
    await expect(row).toContainText(claimValues.description)
    await expect(row).toContainText('01_receipt.pdf')
  })
})
