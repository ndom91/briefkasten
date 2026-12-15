import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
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

const { DEFAULT_FEATURE_FLAGS, parseFeatureFlagsYaml } = await route("lib/feature-flags-parser.ts")
const { extractFeatureFlagOverrides, isFeatureEnabled, resolveFeatureFlags } =
  await route("lib/feature-flags.ts")
const featureFlagsApi = await route("routes/api/v1/feature-flags/+server.ts")
const userApi = await route("routes/api/v1/user/+server.ts")
const bookmarksApi = await route("routes/api/v1/bookmarks/+server.ts")
const bookmarksIndexApi = await route("routes/api/v1/bookmarks/index/+server.ts")

beforeEach(resetDb)

describe("feature-flags YAML parser", () => {
  test("parses standard boolean flags, case-insensitive values, quotes, and comments", () => {
    const yaml = `
      ---
      # Full-line comment
      THEME_TOGGLE: False # inline comment
      PIN_BOOKMARK: "true"
      QUICK_ADD: 'FALSE' # quoted value
      UNKNOWN_FUTURE_FLAG: true
      ...
    `
    const parsed = parseFeatureFlagsYaml(yaml)
    assert.deepEqual(parsed, {
      THEME_TOGGLE: false,
      PIN_BOOKMARK: true,
      QUICK_ADD: false,
      THEME_NATAL: true,
      THEME_CNY: true,
    })
  })

  test("falls back to defaults for omitted keys", () => {
    const parsed = parseFeatureFlagsYaml("THEME_TOGGLE: false\n")
    assert.deepEqual(parsed, {
      ...DEFAULT_FEATURE_FLAGS,
      THEME_TOGGLE: false,
    })
  })

  test("throws on invalid syntax or non-boolean values", () => {
    assert.throws(() => parseFeatureFlagsYaml("THEME_TOGGLE=true"), /Invalid YAML syntax/)
    assert.throws(() => parseFeatureFlagsYaml(": true"), /Missing feature flag key/)
    assert.throws(() => parseFeatureFlagsYaml("THEME_TOGGLE: maybe"), /Invalid boolean value/)
  })

  test("parses the repository root feature-flags.yml cleanly", () => {
    const rootFlagsPath = path.resolve(import.meta.dirname, "../../../feature-flags.yml")
    const parsed = parseFeatureFlagsYaml(readFileSync(rootFlagsPath, "utf8"))
    assert.equal(typeof parsed.THEME_TOGGLE, "boolean")
    assert.equal(typeof parsed.PIN_BOOKMARK, "boolean")
    assert.equal(typeof parsed.QUICK_ADD, "boolean")
    assert.equal(typeof parsed.THEME_NATAL, "boolean")
    assert.equal(typeof parsed.THEME_CNY, "boolean")
  })
})

describe("feature flags helpers & API", () => {
  test("extracts and resolves user overrides over YAML defaults", () => {
    assert.deepEqual(extractFeatureFlagOverrides(null), {})
    assert.deepEqual(extractFeatureFlagOverrides({ featureFlags: "invalid" }), {})
    assert.deepEqual(
      extractFeatureFlagOverrides({
        featureFlags: { THEME_TOGGLE: false, PIN_BOOKMARK: "yes", UNKNOWN: true },
      }),
      { THEME_TOGGLE: false }
    )
    assert.equal(isFeatureEnabled("THEME_TOGGLE"), true)
    assert.equal(isFeatureEnabled("THEME_TOGGLE", { THEME_TOGGLE: false }), false)
    assert.deepEqual(resolveFeatureFlags({ QUICK_ADD: false }), {
      THEME_TOGGLE: true,
      PIN_BOOKMARK: true,
      QUICK_ADD: false,
      THEME_NATAL: true,
      THEME_CNY: true,
    })
  })

  test("GET and PUT /api/v1/feature-flags persist overrides, preserve other settings, and reset", async () => {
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

    const initialRes = await featureFlagsApi.GET(makeEvent())
    assert.equal(initialRes.status, 200)
    const initialBody = await initialRes.json()
    assert.deepEqual(initialBody.overrides, {})
    assert.equal(initialBody.flags.THEME_TOGGLE, true)

    const updateRes = await call(featureFlagsApi.PUT, "PUT", {
      flags: { THEME_TOGGLE: false, QUICK_ADD: false },
    })
    assert.equal(updateRes.status, 200)
    const updatedBody = await updateRes.json()
    assert.deepEqual(updatedBody.overrides, { THEME_TOGGLE: false, QUICK_ADD: false })
    assert.equal(updatedBody.flags.THEME_TOGGLE, false)
    assert.equal(updatedBody.flags.QUICK_ADD, false)
    assert.equal(updatedBody.flags.PIN_BOOKMARK, true)
    assert.equal(state.rows.user[0].settings.personal.compact, true)

    // Updating user settings via /api/v1/user preserves featureFlags overrides
    const userSettingsRes = await call(userApi.PUT, "PUT", {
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
    assert.equal(userSettingsRes.status, 200)
    assert.deepEqual(state.rows.user[0].settings.featureFlags, {
      THEME_TOGGLE: false,
      QUICK_ADD: false,
    })

    // Resetting clears overrides back to YAML defaults
    const resetRes = await call(featureFlagsApi.PUT, "PUT", { reset: true })
    assert.equal(resetRes.status, 200)
    const resetBody = await resetRes.json()
    assert.deepEqual(resetBody.overrides, {})
    assert.equal(resetBody.flags.THEME_TOGGLE, true)
    assert.equal(state.rows.user[0].settings.featureFlags, undefined)
    assert.equal(state.rows.user[0].settings.personal.compact, false)
  })

  test("feature-flags API enforces auth, schema validation, and allowed methods", async () => {
    const unauthGet = await featureFlagsApi.GET(makeEvent({ userId: null }))
    assert.equal(unauthGet.status, 401)
    const unauthPut = await call(
      featureFlagsApi.PUT,
      "PUT",
      { flags: { THEME_TOGGLE: false } },
      { userId: null }
    )
    assert.equal(unauthPut.status, 401)

    const emptyPut = await call(featureFlagsApi.PUT, "PUT", { flags: {} })
    assert.equal(emptyPut.status, 400)
    const unknownKeyPut = await call(featureFlagsApi.PUT, "PUT", {
      flags: { UNKNOWN_FLAG: true },
    })
    assert.equal(unknownKeyPut.status, 400)

    const fallbackRes = await featureFlagsApi.fallback(
      makeEvent({ request: new Request("http://localhost/", { method: "DELETE" }) })
    )
    assert.equal(fallbackRes.status, 405)
  })

  test("disabling PIN_BOOKMARK via Settings override or YAML blocks pin updates and skips pinned sort order", async () => {
    const seededUser = seed("user", { id: USER, settings: {} })
    state.rows.user = [{ ...seededUser, id: USER }]

    const olderPinned = seed("bookmark", {
      userId: USER,
      url: "https://older.example",
      title: "Older pinned",
      pinned: true,
      tags: [],
      createdAt: new Date("2025-01-01T00:00:00.000Z"),
    })
    const newerUnpinned = seed("bookmark", {
      userId: USER,
      url: "https://newer.example",
      title: "Newer unpinned",
      pinned: false,
      tags: [],
      createdAt: new Date("2025-06-01T00:00:00.000Z"),
    })

    // Disable PIN_BOOKMARK via user Settings override while YAML default stays true
    setFeatureFlags({ PIN_BOOKMARK: true })
    const toggleOff = await call(featureFlagsApi.PUT, "PUT", {
      flags: { PIN_BOOKMARK: false },
    })
    assert.equal(toggleOff.status, 200)

    const putRes = await call(bookmarksApi.PUT, "PUT", {
      id: newerUnpinned.id,
      update: { pinned: true },
    })
    assert.equal(putRes.status, 403)
    assert.match((await putRes.json()).error, /disabled/i)

    const getRes = await bookmarksApi.GET(makeEvent({ url: "http://localhost/api/v1/bookmarks" }))
    assert.equal(getRes.status, 200)
    const { data } = await getRes.json()
    assert.deepEqual(
      data.map((b) => b.id),
      [newerUnpinned.id, olderPinned.id]
    )

    const indexRes = await bookmarksIndexApi.GET(
      makeEvent({ url: "http://localhost/api/v1/bookmarks/index" })
    )
    assert.equal(indexRes.status, 200)
    const indexBody = await indexRes.json()
    assert.deepEqual(
      indexBody.data.map((b) => b.id),
      [newerUnpinned.id, olderPinned.id]
    )
  })
})
