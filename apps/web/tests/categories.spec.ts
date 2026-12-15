import { expect, test, type Page } from "@playwright/test"
import { newUser, signOutByCookies, signUp } from "./support"

const createCategory = async (page: Page, name: string, description: string) => {
  const form = page.locator('form[action="?/createCategory"]')
  await form.locator('input[name="name"]').fill(name)
  await form.locator('input[name="description"]').fill(description)
  await form.getByRole("button", { name: "Save", exact: true }).click()
}

test.describe("categories", () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page, newUser())
    await page.goto("/categories")
    await expect(page).toHaveTitle("Briefkasten | Categories")
  })

  test("creates a category and lists it", async ({ page }) => {
    await createCategory(page, "Reading list", "Articles to read later")

    await expect(page.getByText("Category Created")).toBeVisible()
    const row = page.getByRole("row", { name: /Reading list/ })
    await expect(row).toBeVisible()
    await expect(row).toContainText("Articles to read later")
  })

  test("deletes a category", async ({ page }) => {
    await createCategory(page, "Temporary", "Will be removed")
    const row = page.getByRole("row", { name: /Temporary/ })
    await expect(row).toBeVisible()

    await row.locator('button[type="submit"]').click()

    await expect(row).toHaveCount(0)
  })

  test("a user does not see categories created by another user", async ({ page }) => {
    await createCategory(page, "Private category", "Only for the first user")
    await expect(page.getByRole("row", { name: /Private category/ })).toBeVisible()

    await signOutByCookies(page)
    await signUp(page, newUser())
    await page.goto("/categories")

    await expect(page).toHaveTitle("Briefkasten | Categories")
    await expect(page.getByRole("row", { name: /Private category/ })).toHaveCount(0)
  })
})
