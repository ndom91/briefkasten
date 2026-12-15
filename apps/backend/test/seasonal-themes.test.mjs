import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  USER,
  call,
  makeEvent,
  resetDb,
  route,
  seed,
  setFeatureFlags,
  state,
} from "./helpers/crud-harness.mjs"

const {
  extractSeasonalTheme,
  getAvailableSeasonalThemes,
  isSeasonalTheme,
  isSeasonalThemeAllowed,
  resolveSeasonalTheme,
} = await route("lib/seasonal-themes.ts")
const themeApi = await route("routes/api/v1/theme/+server.ts")
const featureFlagsApi = await route("routes/api/v1/feature-flags/+server.ts")
const userApi = await route("routes/api/v1/user/+server.ts")

beforeEach(resetDb)

describe("seasonal theme helpers", () => {
  test("validates and extracts seasonalTheme safely from user settings", () => {
    for (const valid of ["default", "christmas", "cny"]) {
      assert.equal(isSeasonalTheme(valid), true)
    }
    assert.equal(isSeasonalTheme("halloween"), false)
    assert.equal(isSeasonalTheme(123), false)

    assert.equal(extractSeasonalTheme(null), "default")
    assert.equal(extractSeasonalTheme({ seasonalTheme: "invalid" }), "default")
    assert.equal(extractSeasonalTheme({ seasonalTheme: "christmas" }), "christmas")
    assert.equal(extractSeasonalTheme({ seasonalTheme: "cny" }), "cny")
  })

  test("resolves allowed and available seasonal themes from feature flags", () => {
    const allEnabled = {
      THEME_TOGGLE: true,
      PIN_BOOKMARK: true,
      QUICK_ADD: true,
      EVENT_THEMES: true,
    }
    for (const id of ["default", "christmas", "cny"]) {
      assert.equal(isSeasonalThemeAllowed(id, allEnabled), true)
    }
    assert.deepEqual(
      getAvailableSeasonalThemes(allEnabled).map((t) => t.id),
      ["default", "christmas", "cny"]
    )

    // One EVENT_THEMES flag controls both event themes together
    const eventThemesDisabled = { ...allEnabled, EVENT_THEMES: false }
    assert.equal(resolveSeasonalTheme("christmas", eventThemesDisabled), "default")
    assert.equal(resolveSeasonalTheme("cny", eventThemesDisabled), "default")
    assert.equal(isSeasonalThemeAllowed("default", eventThemesDisabled), true)
    assert.deepEqual(
      getAvailableSeasonalThemes(eventThemesDisabled).map((t) => t.id),
      ["default"]
    )
  })
})

describe("seasonal theme API", () => {
  test("GET and PUT /api/v1/theme persist theme, preserve settings, and respect feature flags", async () => {
    const seededUser = seed("user", {
      id: USER,
      settings: {
        personal: { compact: true },
        ai: {
          tts: { enabled: false, speaker: "default", location: "Browser" },
          summarization: { enabled: true },
        },
      },
    })
    state.rows.user = [{ ...seededUser, id: USER }]

    const initialRes = await themeApi.GET(makeEvent())
    assert.equal(initialRes.status, 200)
    const initialBody = await initialRes.json()
    assert.equal(initialBody.theme, "default")
    assert.deepEqual(initialBody.availableThemes, ["default", "christmas", "cny"])

    // Switch between Christmas and CNY
    for (const nextTheme of ["christmas", "cny"]) {
      const res = await call(themeApi.PUT, "PUT", { theme: nextTheme })
      assert.equal(res.status, 200)
      assert.equal((await res.json()).theme, nextTheme)
      assert.equal(state.rows.user[0].settings.seasonalTheme, nextTheme)
    }
    assert.equal(state.rows.user[0].settings.personal.compact, true)

    // Updating user settings via /api/v1/user preserves seasonalTheme
    const userRes = await call(userApi.PUT, "PUT", {
      data: {
        settings: {
          personal: { compact: false },
          ai: {
            tts: { enabled: true, speaker: "default", location: "Browser" },
            summarization: { enabled: false },
          },
        },
      },
    })
    assert.equal(userRes.status, 200)
    assert.equal(state.rows.user[0].settings.seasonalTheme, "cny")

    // Disabling EVENT_THEMES resolves stored cny back to default on GET and rejects PUT with 403
    const disableEventThemes = await call(featureFlagsApi.PUT, "PUT", {
      flags: { EVENT_THEMES: false },
    })
    assert.equal(disableEventThemes.status, 200)

    const resolvedRes = await themeApi.GET(makeEvent())
    assert.equal(resolvedRes.status, 200)
    const resolvedBody = await resolvedRes.json()
    assert.equal(resolvedBody.theme, "default")
    assert.deepEqual(resolvedBody.availableThemes, ["default"])

    const forbiddenRes = await call(themeApi.PUT, "PUT", { theme: "cny" })
    assert.equal(forbiddenRes.status, 403)
    const forbiddenChristmasRes = await call(themeApi.PUT, "PUT", { theme: "christmas" })
    assert.equal(forbiddenChristmasRes.status, 403)

    // Switch back to default removes seasonalTheme key cleanly
    const defaultRes = await call(themeApi.PUT, "PUT", { theme: "default" })
    assert.equal(defaultRes.status, 200)
    assert.equal(state.rows.user[0].settings.seasonalTheme, undefined)
  })

  test("theme API enforces auth, validation, feature flags, and allowed methods", async () => {
    const unauthGet = await themeApi.GET(makeEvent({ userId: null }))
    assert.equal(unauthGet.status, 401)
    const unauthPut = await call(themeApi.PUT, "PUT", { theme: "cny" }, { userId: null })
    assert.equal(unauthPut.status, 401)

    const invalidPut = await call(themeApi.PUT, "PUT", { theme: "halloween" })
    assert.equal(invalidPut.status, 400)

    setFeatureFlags({ EVENT_THEMES: false })
    const disabledPut = await call(themeApi.PUT, "PUT", { theme: "christmas" })
    assert.equal(disabledPut.status, 403)

    const fallbackRes = await themeApi.fallback(
      makeEvent({ request: new Request("http://localhost/", { method: "DELETE" }) })
    )
    assert.equal(fallbackRes.status, 405)
  })
})
