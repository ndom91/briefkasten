import { expect, type Page } from "@playwright/test"

export type TestUser = { name: string; email: string; password: string }

export const newUser = (): TestUser => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return {
    name: "E2E User",
    email: `e2e-${id}@example.com`,
    password: "e2e-password-123",
  }
}

export const signUp = async (page: Page, user: TestUser) => {
  await page.goto("/login")
  await page.getByRole("button", { name: "Sign up", exact: true }).click()
  await page.locator("#signup-name").fill(user.name)
  await page.locator("#signup-email").fill(user.email)
  await page.locator("#signup-password").fill(user.password)
  await page.getByRole("button", { name: "Sign Up", exact: true }).click()
  await page.waitForURL((url) => url.pathname === "/")
}

export const signIn = async (page: Page, user: TestUser) => {
  await page.goto("/login")
  await page.locator("#email").fill(user.email)
  await page.locator("#password").fill(user.password)
  await page.getByRole("button", { name: "Continue", exact: true }).click()
  await page.waitForURL((url) => url.pathname === "/")
}

export const signOutByCookies = async (page: Page) => {
  await page.context().clearCookies()
  await page.goto("/login")
  await expect(page.locator("#email")).toBeVisible()
}
