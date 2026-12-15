import { randomUUID } from "node:crypto"
import { expect, type Page } from "@playwright/test"

export type TestUser = { name: string; email: string; password: string }

export const newUser = (): TestUser => {
  return {
    name: "E2E User",
    email: `e2e-${randomUUID()}@example.com`,
    password: "e2e-password-123",
  }
}

export const openLogin = async (page: Page) => {
  await page.goto("/login")
  await page.waitForLoadState("networkidle")
}

// The sign-up form sits on the back of a flipping card, so a pointer click is
// intercepted by the card wrapper. Submitting with Enter is what a keyboard user does.
export const submitSignUp = async (page: Page) => {
  await page.locator("#signup-password").press("Enter")
}

export const signUp = async (page: Page, user: TestUser) => {
  await openLogin(page)
  await page.getByRole("button", { name: "Sign up", exact: true }).click()
  await page.locator("#signup-name").fill(user.name)
  await page.locator("#signup-email").fill(user.email)
  await page.locator("#signup-password").fill(user.password)
  await submitSignUp(page)
  await page.waitForURL((url) => url.pathname === "/")
}

export const signIn = async (page: Page, user: TestUser) => {
  await openLogin(page)
  await page.locator("#email").fill(user.email)
  await page.locator("#password").fill(user.password)
  await page.getByRole("button", { name: "Continue", exact: true }).click()
  await page.waitForURL((url) => url.pathname === "/")
}

export const signOutByCookies = async (page: Page) => {
  await page.context().clearCookies()
  await openLogin(page)
  await expect(page.locator("#email")).toBeVisible()
}
