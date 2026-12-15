import { expect, test } from "@playwright/test"
import { newUser, signUp } from "./support"

const pages = [
  { path: "/bookmarks", title: "Briefkasten | Bookmarks" },
  { path: "/archives", title: "Briefkasten | Archives" },
  { path: "/feeds", title: "Briefkasten | Feeds" },
  { path: "/tags", title: "Briefkasten | Tags" },
  { path: "/categories", title: "Briefkasten | Categories" },
  { path: "/settings", title: "Briefkasten | Settings" },
]

test.describe("navigation", () => {
  test("a signed-in user can open every dashboard page", async ({ page }) => {
    await signUp(page, newUser())

    for (const { path, title } of pages) {
      await page.goto(path)
      await expect(page, `${path} should load`).toHaveTitle(title)
    }
  })

  test("every dashboard page redirects visitors to the login page", async ({ page }) => {
    for (const { path } of pages) {
      await page.goto(path)
      await expect(page, `${path} should require login`).toHaveURL(/\/login\?redirectTo=/)
    }
  })
})
