import { expect, test, type Page } from "@playwright/test"
import { createBookmarks, gotoSettled, newUser, signUp } from "./support"

const rows = (page: Page) => page.locator('div[role="row"][data-pinned]')

const rowFor = (page: Page, title: string) => rows(page).filter({ hasText: title })

const pinButton = (page: Page, title: string, name: string | RegExp = "Pin") =>
  rowFor(page, title).getByRole("button", { name, exact: typeof name === "string" })

const pin = async (page: Page, title: string) => {
  await rowFor(page, title).hover()
  await pinButton(page, title).click()
  await expect(rowFor(page, title)).toHaveAttribute("data-pinned", "true")
}

const titlesFor = (count: number) =>
  Array.from({ length: count }, (_, i) => `Pin test ${i + 1} ${Date.now().toString(36)}`)

test.describe("pin bookmark", () => {
  test.beforeEach(async ({ page }) => {
    await signUp(page, newUser())
  })

  test("pins a bookmark, shows the Pinned badge and keeps it after a reload", async ({ page }) => {
    const [title] = titlesFor(1)
    await createBookmarks(page, [title])
    await gotoSettled(page, "/bookmarks")
    await expect(rowFor(page, title)).toHaveAttribute("data-pinned", "false")

    await pin(page, title)

    await expect(page.getByText("Bookmark pinned")).toBeVisible()
    await expect(rowFor(page, title)).toContainText("Pinned")

    await gotoSettled(page, "/bookmarks")

    await expect(rowFor(page, title)).toHaveAttribute("data-pinned", "true")
  })

  test("unpins a pinned bookmark", async ({ page }) => {
    const [title] = titlesFor(1)
    await createBookmarks(page, [title])
    await gotoSettled(page, "/bookmarks")
    await pin(page, title)

    await rowFor(page, title).hover()
    await pinButton(page, title, "Unpin").click()

    await expect(rowFor(page, title)).toHaveAttribute("data-pinned", "false")
    await expect(rowFor(page, title)).not.toContainText("Pinned")
  })

  test("shows pinned bookmarks first after a reload", async ({ page }) => {
    const [oldest, middle, newest] = titlesFor(3)
    await createBookmarks(page, [oldest, middle, newest])
    await gotoSettled(page, "/bookmarks")
    await expect(rows(page)).toHaveCount(3)
    await expect(rows(page).first()).toContainText(newest)

    await pin(page, oldest)
    await gotoSettled(page, "/bookmarks")

    await expect(rows(page).first()).toContainText(oldest)
    await expect(rows(page).first()).toHaveAttribute("data-pinned", "true")
  })

  test("allows at most 3 pinned bookmarks", async ({ page }) => {
    const titles = titlesFor(4)
    await createBookmarks(page, titles)
    await gotoSettled(page, "/bookmarks")
    await expect(rows(page)).toHaveCount(4)

    for (const title of titles.slice(0, 3)) {
      await pin(page, title)
    }

    await rowFor(page, titles[3]).hover()
    await expect(pinButton(page, titles[3], /Maximum 3 pinned bookmarks reached/)).toBeDisabled()
    await expect(rowFor(page, titles[3])).toHaveAttribute("data-pinned", "false")
  })

  test("turning Pin Bookmark off in Settings hides the pin buttons", async ({ page }) => {
    const [title] = titlesFor(1)
    await createBookmarks(page, [title])
    await gotoSettled(page, "/bookmarks")
    await rowFor(page, title).hover()
    await expect(pinButton(page, title)).toBeVisible()

    await gotoSettled(page, "/settings")
    await page.getByRole("switch", { name: "Toggle Pin Bookmark" }).click()
    await expect(page.getByText("PIN_BOOKMARK disabled")).toBeVisible()

    await gotoSettled(page, "/bookmarks")
    await rowFor(page, title).hover()

    await expect(rowFor(page, title)).toBeVisible()
    await expect(pinButton(page, title)).toHaveCount(0)
  })
})
