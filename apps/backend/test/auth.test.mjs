import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import { act, call, makeEvent, resetDb, route } from "./helpers/crud-harness.mjs"

const categories = await route("routes/(dashboard)/categories/+page.server.ts")
const tags = await route("routes/(dashboard)/tags/+page.server.ts")
const bookmarks = await route("routes/(dashboard)/bookmarks/+page.server.ts")
const archives = await route("routes/(dashboard)/archives/+page.server.ts")
const settings = await route("routes/(dashboard)/settings/+page.server.ts")
const home = await route("routes/(dashboard)/+page.server.ts")
const tagsApi = await route("routes/api/v1/tags/+server.ts")
const feedsApi = await route("routes/api/v1/feeds/+server.ts")
const markAllReadApi = await route("routes/api/v1/feeds/mark-all-read/+server.ts")

beforeEach(resetDb)

// --- Authentication guards ---

describe("authentication guards", () => {
  test("form actions reject unauthenticated users with 401", async () => {
    const cases = [
      [categories.actions, "createCategory", { name: "Work" }],
      [categories.actions, "deleteCategory", { id: "x" }],
      [tags.actions, "createTag", { name: "svelte" }],
      [tags.actions, "deleteTag", { id: "x" }],
      [bookmarks.actions, "deleteBookmark", { bookmarkId: "x" }],
      [archives.actions, "deleteBookmark", { bookmarkId: "x" }],
      [settings.actions, "deleteFeed", { feedId: "x" }],
    ]
    for (const [actions, name, fields] of cases) {
      const result = await act(actions, name, fields, { userId: null })
      assert.equal(result.status, 401, `${name} should return 401`)
    }
  })

  test("page loads redirect unauthenticated users to the login page", async () => {
    for (const load of [categories.load, tags.load, archives.load, home.load, bookmarks.load]) {
      await assert.rejects(
        async () => load(makeEvent({ userId: null, url: "http://localhost/page?x=1" })),
        (error) => error.status === 303 && error.location.startsWith("/login?redirectTo=")
      )
    }
  })

  test("API handlers reject unauthenticated users", async () => {
    const response = await call(tagsApi.PUT, "PUT", { data: {} }, { userId: null })
    assert.equal(response.status, 401)
    const feeds = await feedsApi.GET(makeEvent({ userId: null }))
    assert.equal(feeds.status, 401)
    const markAll = await call(markAllReadApi.POST, "POST", { feedId: "x" }, { userId: null })
    assert.equal(markAll.status, 401)
  })
})
