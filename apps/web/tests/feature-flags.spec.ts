import { expect, test, type Page } from "@playwright/test"
import { gotoSettled, newUser, signUp } from "./support"

const flagSwitch = (page: Page, label: string) =>
  page.getByRole("switch", { name: `Toggle ${label}` })

const themePicker = (page: Page) => page.getByRole("button", { name: "Choose seasonal theme" })

test.describe("feature flags", () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page, newUser())
    await gotoSettled(page, "/settings")
  })

  test("lists the flags with one Event Themes toggle instead of one per theme", async ({
    page,
  }) => {
    for (const label of ["Theme Toggle", "Pin Bookmark", "Quick Add", "Event Themes"]) {
      await expect(flagSwitch(page, label)).toBeChecked()
    }

    await expect(flagSwitch(page, "Christmas Theme")).toHaveCount(0)
    await expect(flagSwitch(page, "Chinese New Year Theme")).toHaveCount(0)
  })

  test("turning Event Themes off removes both event themes together", async ({ page }) => {
    await expect(themePicker(page)).toBeVisible()

    await flagSwitch(page, "Event Themes").click()

    await expect(page.getByText("EVENT_THEMES disabled")).toBeVisible()
    await expect(flagSwitch(page, "Event Themes")).not.toBeChecked()
    await expect(themePicker(page)).toHaveCount(0)
    await expect(page.getByRole("button", { name: /Christmas/ })).toBeDisabled()
    await expect(page.getByRole("button", { name: /Chinese New Year/ })).toBeDisabled()

    await flagSwitch(page, "Event Themes").click()

    await expect(flagSwitch(page, "Event Themes")).toBeChecked()
    await expect(themePicker(page)).toBeVisible()
  })

  test("turning Theme Toggle off removes the light and dark button", async ({ page }) => {
    const lightDark = page.getByRole("button", { name: /Switch to (light|dark) mode/ })
    await expect(lightDark).toBeVisible()

    await flagSwitch(page, "Theme Toggle").click()

    await expect(page.getByText("THEME_TOGGLE disabled")).toBeVisible()
    await expect(lightDark).toHaveCount(0)
  })

  test("a flag choice is saved for the user and survives a reload", async ({ page }) => {
    await flagSwitch(page, "Quick Add").click()
    await expect(page.getByText("QUICK_ADD disabled")).toBeVisible()

    await gotoSettled(page, "/settings")

    await expect(flagSwitch(page, "Quick Add")).not.toBeChecked()
    await expect(page.getByText("Custom", { exact: true })).toBeVisible()
  })

  test("Reset to defaults puts every flag back", async ({ page }) => {
    const reset = page.getByRole("button", { name: "Reset to defaults" })
    await expect(reset).toBeDisabled()

    await flagSwitch(page, "Event Themes").click()
    await expect(flagSwitch(page, "Event Themes")).not.toBeChecked()
    await expect(reset).toBeEnabled()

    await reset.click()

    await expect(page.getByText("Feature flags reset to YAML defaults")).toBeVisible()
    await expect(flagSwitch(page, "Event Themes")).toBeChecked()
    await expect(reset).toBeDisabled()
  })
})
