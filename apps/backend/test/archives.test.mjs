import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  OTHER_USER,
  USER,
  act,
  call,
  db,
  makeEvent,
  resetDb,
  route,
  seed,
  state,
} from "./helpers/crud-harness.mjs"

const archives = await route("routes/(dashboard)/archives/+page.server.ts")
const bookmarksApi = await route("routes/api/v1/bookmarks/+server.ts")

beforeEach(resetDb)

// --- Archives: read, unarchive (update), delete ---

describe("archives", () => {
  test("read lists only archived bookmarks of the signed-in user", async () => {
    seed("bookmark", { url: "https://a.com", userId: USER, archived: true })
    seed("bookmark", { url: "https://b.com", userId: USER })
    seed("bookmark", { url: "https://c.com", userId: OTHER_USER, archived: true })
    const result = await archives.load(makeEvent())
    assert.equal(result.bookmarks.count, 1)
    assert.equal(result.bookmarks.data[0].url, "https://a.com")
  })

  test("read falls back to an empty list when the query fails", async () => {
    const original = db.bookmark.findManyAndCount
    db.bookmark.findManyAndCount = async () => {
      throw new Error("db down")
    }
    try {
      const result = await archives.load(makeEvent())
      assert.deepEqual(result.bookmarks, { data: [], count: 0 })
    } finally {
      db.bookmark.findManyAndCount = original
    }
  })

  test("unarchive moves a bookmark back to the bookmark list", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER, archived: true })
    await call(bookmarksApi.PUT, "PUT", { id: bookmark.id, update: { archived: false } })
    const result = await archives.load(makeEvent())
    assert.equal(result.bookmarks.count, 0)
  })

  test("delete removes an archived bookmark", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER, archived: true })
    const result = await act(archives.actions, "deleteBookmark", { bookmarkId: bookmark.id })
    assert.equal(result.type, "success")
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("delete requires a bookmark id", async () => {
    const result = await act(archives.actions, "deleteBookmark", {})
    assert.equal(result.status, 400)
  })
})
