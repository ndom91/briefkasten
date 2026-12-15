import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import { USER, call, resetDb, route, seed, state } from "./helpers/crud-harness.mjs"

const userApi = await route("routes/api/v1/user/+server.ts")

beforeEach(resetDb)

// --- Settings: update user preferences ---

describe("user settings", () => {
  const settingsPayload = (summarization) => ({
    data: {
      settings: {
        personal: { compact: true },
        ai: {
          tts: { enabled: false, speaker: "default", location: "Browser" },
          summarization: { enabled: summarization },
        },
      },
    },
  })

  test("update stores the settings for the signed-in user", async () => {
    const user = seed("user", { id: USER, settings: null })
    state.rows.user = [{ ...user, id: USER }]
    const response = await call(userApi.PUT, "PUT", settingsPayload(true))
    assert.equal(response.status, 200)
    assert.equal(state.rows.user[0].settings.ai.summarization.enabled, true)
  })

  test("update rejects settings with an unexpected shape", async () => {
    const response = await call(userApi.PUT, "PUT", {
      data: { settings: { personal: { theme: "x" } } },
    })
    assert.equal(response.status, 400)
  })

  test("update requires a signed-in user", async () => {
    const response = await call(userApi.PUT, "PUT", settingsPayload(true), { userId: null })
    assert.equal(response.status, 401)
  })
})
