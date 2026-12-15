import { expect, test, type Page } from "@playwright/test"
import { gotoSettled, newUser, signUp } from "./support"

const html = (page: Page) => page.locator("html")

const pickTheme = async (page: Page, label: string) => {
  await page.getByRole("button", { name: "Choose seasonal theme" }).click()
  await page.getByRole("button", { name: new RegExp(label) }).click()
}

// The theme picker lives in the navbar. Its items share names with the cards on the Settings
// page, so the picker tests run on /bookmarks and only the cards test opens Settings.
test.describe("themes", () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page, newUser())
    await gotoSettled(page, "/bookmarks")
  })

  test("starts on the default theme", async ({ page }) => {
    await expect(html(page)).not.toHaveAttribute("data-seasonal-theme", /.+/)
  })

  test("switches to Christmas and remembers it after a reload", async ({ page }) => {
    await pickTheme(page, "Christmas")

    await expect(html(page)).toHaveAttribute("data-seasonal-theme", "christmas")

    await gotoSettled(page, "/bookmarks")

    await expect(html(page)).toHaveAttribute("data-seasonal-theme", "christmas")
  })

  test("switches to Chinese New Year and back to the default theme", async ({ page }) => {
    await pickTheme(page, "Chinese New Year")
    await expect(html(page)).toHaveAttribute("data-seasonal-theme", "cny")

    await pickTheme(page, "Default")

    await expect(html(page)).not.toHaveAttribute("data-seasonal-theme", /.+/)
  })

  test("the Settings theme cards mark the active theme", async ({ page }) => {
    await gotoSettled(page, "/settings")
    const christmas = page.getByRole("button", { name: /Christmas/ })
    await expect(christmas).toHaveAttribute("aria-pressed", "false")

    await christmas.click()

    await expect(christmas).toHaveAttribute("aria-pressed", "true")
    await expect(html(page)).toHaveAttribute("data-seasonal-theme", "christmas")
  })

  test("the light and dark switch still works and is remembered", async ({ page }) => {
    await page.getByRole("button", { name: "Switch to dark mode" }).click()

    await expect(html(page)).toHaveClass(/dark/)
    await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible()

    await gotoSettled(page, "/bookmarks")

    await expect(html(page)).toHaveClass(/dark/)
  })
})
