import { expect, test } from "@playwright/test"

test('has title "Briefkasten"', async ({ page }) => {
  await page.goto(process.env.PW_URL ?? "http://localhost:3000")

  // Expect a title "to contain" a substring.
  await expect(page).toHaveTitle(/Briefkasten/)
})

test("offers email and password sign-in", async ({ page }) => {
  await page.goto(new URL("/login", process.env.PW_URL ?? "http://localhost:3000").href)

  await expect(page.locator('input[name="email"][type="email"]').first()).toBeVisible()
  await expect(page.locator('input[autocomplete="current-password"]')).toBeVisible()
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: /continue with (github|google)/i })).toHaveCount(0)
})
