import { expect, test } from "@playwright/test"
import { newUser, signIn, signOutByCookies, signUp } from "./support"

test.describe("authentication", () => {
  test("sends visitors to the login page and remembers where they were going", async ({ page }) => {
    await page.goto("/categories")

    await expect(page).toHaveURL(/\/login\?redirectTo=%2Fcategories$/)
  })

  test("sign-in tells an unknown email to sign up first", async ({ page }) => {
    await page.goto("/login")
    await page.locator("#email").fill(newUser().email)
    await page.locator("#password").fill("whatever-123")
    await page.getByRole("button", { name: "Continue", exact: true }).click()

    await expect(
      page.getByText("No account found with this email. Please sign up first.")
    ).toBeVisible()
  })

  test("sign-in rejects a malformed email address", async ({ page }) => {
    await page.goto("/login")
    await page.locator("#email").fill("not-an-email")
    await page.locator("#password").fill("whatever-123")
    await page.getByRole("button", { name: "Continue", exact: true }).click()

    await expect(page.getByText("Please enter a valid email address.")).toBeVisible()
  })

  test("sign-up requires a password of at least 8 characters", async ({ page }) => {
    const user = newUser()
    await page.goto("/login")
    await page.getByRole("button", { name: "Sign up", exact: true }).click()
    await page.locator("#signup-name").fill(user.name)
    await page.locator("#signup-email").fill(user.email)
    await page.locator("#signup-password").fill("short")
    await page.getByRole("button", { name: "Sign Up", exact: true }).click()

    await expect(page.getByText("Password must be at least 8 characters long.")).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test("a new user can sign up and reach the dashboard", async ({ page }) => {
    await signUp(page, newUser())

    await expect(page).toHaveURL("/")
  })

  test("a registered user can sign in again", async ({ page }) => {
    const user = newUser()
    await signUp(page, user)
    await signOutByCookies(page)

    await signIn(page, user)

    await expect(page).toHaveURL("/")
  })

  test("sign-in refuses a wrong password", async ({ page }) => {
    const user = newUser()
    await signUp(page, user)
    await signOutByCookies(page)

    await page.locator("#email").fill(user.email)
    await page.locator("#password").fill("not-the-password-1")
    await page.getByRole("button", { name: "Continue", exact: true }).click()

    await expect(page.getByText("Incorrect email or password. Please try again.")).toBeVisible()
    await expect(page).toHaveURL(/\/login/)
  })

  test("sign-up refuses an email that is already registered", async ({ page }) => {
    const user = newUser()
    await signUp(page, user)
    await signOutByCookies(page)

    await page.getByRole("button", { name: "Sign up", exact: true }).click()
    await page.locator("#signup-name").fill(user.name)
    await page.locator("#signup-email").fill(user.email)
    await page.locator("#signup-password").fill(user.password)
    await page.getByRole("button", { name: "Sign Up", exact: true }).click()

    await expect(page.getByText(/already exists/i)).toBeVisible()
  })
})
