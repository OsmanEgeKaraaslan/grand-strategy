import { expect, test } from '@playwright/test'

test('explore the starting territory of a Grand Campaign nation', async ({ page }) => {
  await page.goto('/')
  const factions = page.getByRole('region', { name: /Ten nations/ })
  await expect(factions.getByRole('button')).toHaveCount(10)
  await expect(factions.locator('.atlas__province')).toHaveCount(72)
  const nation = factions.getByRole('button', { name: /Empire of Porvolo/ })
  await nation.click()
  await expect(nation).toHaveAttribute('aria-pressed', 'true')
  await expect(factions.getByText(/Empire of Porvolo: .* provinces at the start/)).toBeVisible()
})

test('registration requires consent before contacting the identity provider', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/auth/v1/**', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('link', { name: 'Create account', exact: true }).click()
  await page.getByLabel('Display name').fill('Aldric')
  await page.getByLabel('Email').fill('aldric@example.test')
  for (const label of ['Password', 'Confirm password']) {
    await page.getByLabel(label, { exact: true }).fill('example-only-123')
  }
  await page.getByRole('button', { name: 'Register' }).click()
  await expect(page.getByRole('alert')).toContainText('Please accept the Terms of Service')
  expect(requests).toEqual([])
})

test('opening a campaign without a session redirects to sign-in', async ({ page }) => {
  await page.goto('/games/example/play')
  await expect(page).toHaveURL('/login')
})
