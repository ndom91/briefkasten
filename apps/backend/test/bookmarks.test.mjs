import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  OTHER_USER,
  USER,
  WORKER_URL,
  act,
  call,
  callsOf,
  formRequest,
  makeEvent,
  resetDb,
  route,
  seed,
  state,
} from "./helpers/crud-harness.mjs"

const bookmarks = await route("routes/(dashboard)/bookmarks/+page.server.ts")
const bookmarksApi = await route("routes/api/v1/bookmarks/+server.ts")
const bookmarksShareApi = await route("routes/api/v1/bookmarks/share/+server.ts")

beforeEach(resetDb)

// --- Bookmarks: create (quick add, API, share), read, update (edit, archive), delete ---

describe("bookmarks", () => {
  const quickAdd = (fields, options) =>
    act(
      bookmarks.actions,
      "quickAdd",
      { title: "Svelte", url: "https://svelte.dev", ...fields },
      options
    )

  test("quick add creates a bookmark and queues the screenshot worker", async () => {
    const workerCalls = []
    const fetch = async (url, init) => {
      workerCalls.push({ url, body: JSON.parse(init.body) })
      return new Response("{}")
    }
    const result = await quickAdd({}, { fetch })
    assert.equal(result.form.message.text, "Bookmark Added!")
    assert.equal(state.rows.bookmark.length, 1)
    assert.equal(state.rows.bookmark[0].url, "https://svelte.dev")
    assert.equal(state.rows.bookmark[0].userId, USER)
    assert.equal(state.rows.bookmark[0].desc, "Fetched description")
    assert.deepEqual(workerCalls, [
      { url: `${WORKER_URL}/v1/bookmark`, body: { data: [{ url: "https://svelte.dev" }] } },
    ])
  })

  test("quick add keeps the description typed by the user", async () => {
    await quickAdd({ description: "My note" })
    assert.equal(state.rows.bookmark[0].desc, "My note")
  })

  test("quick add assigns an existing category", async () => {
    const category = seed("category", { name: "Dev", userId: USER })
    const result = await quickAdd({ categoryId: category.id })
    assert.equal(result.form.message.bookmark.category.name, "Dev")
    assert.equal(state.rows.bookmark[0].categoryId, category.id)
  })

  test("quick add rejects a category owned by another user", async () => {
    const category = seed("category", { name: "Theirs", userId: OTHER_USER })
    const result = await quickAdd({ categoryId: category.id })
    assert.equal(result.status, 400)
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("quick add validates title and url", async () => {
    const shortTitle = await quickAdd({ title: "a" })
    const badUrl = await quickAdd({ url: "not-a-url" })
    assert.equal(shortTitle.status, 400)
    assert.equal(badUrl.status, 400)
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("quick add requires a signed-in user", async () => {
    const result = await quickAdd({}, { userId: null })
    assert.equal(result.status, 401)
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("quick add reports a server error when the metadata fetch fails", async () => {
    const original = globalThis.__crud.fetchBookmarkMetadata
    globalThis.__crud.fetchBookmarkMetadata = async () => {
      throw new Error("network down")
    }
    try {
      const result = await quickAdd({})
      assert.equal(result.status, 500)
      assert.equal(state.rows.bookmark.length, 0)
    } finally {
      globalThis.__crud.fetchBookmarkMetadata = original
    }
  })

  test("API create adds bookmarks, creates missing tags and queues the worker", async () => {
    const workerCalls = []
    const fetch = async (url, init) => {
      workerCalls.push({ url, body: JSON.parse(init.body) })
      return new Response("{}")
    }
    const response = await call(
      bookmarksApi.POST,
      "POST",
      [{ url: "https://example.com", title: "Example", tags: ["news", "tech", "news"] }],
      { fetch }
    )
    const body = await response.json()
    assert.equal(body.count, 1)
    assert.deepEqual(body.data[0].tags.map((tag) => tag.name).sort(), ["news", "tech"])
    assert.deepEqual(state.rows.tag.map((tag) => tag.name).sort(), ["news", "tech"])
    assert.equal(workerCalls[0].url, `${WORKER_URL}/v1/bookmark`)
  })

  test("API create merges duplicate urls and unarchives an existing bookmark", async () => {
    const existing = seed("bookmark", { url: "https://example.com", userId: USER, archived: true })
    const response = await call(bookmarksApi.POST, "POST", [
      { url: "https://example.com", tags: ["a"] },
      { url: "https://example.com", tags: ["b"] },
    ])
    const body = await response.json()
    assert.equal(body.count, 1)
    assert.equal(state.rows.bookmark.length, 1)
    assert.equal(state.rows.bookmark[0].id, existing.id)
    assert.equal(state.rows.bookmark[0].archived, false)
  })

  test("API create rejects invalid input with 400", async () => {
    const response = await call(bookmarksApi.POST, "POST", [{ url: "nope" }])
    assert.equal(response.status, 400)
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("API create rejects a category owned by another user", async () => {
    const category = seed("category", { name: "Theirs", userId: OTHER_USER })
    const response = await call(bookmarksApi.POST, "POST", [
      { url: "https://example.com", categoryId: category.id },
    ])
    assert.equal(response.status, 400)
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("share target creates a bookmark and redirects", async () => {
    const request = formRequest({ link: "https://shared.example.com" })
    await assert.rejects(
      async () => bookmarksShareApi.POST(makeEvent({ request })),
      (error) => error.status === 303 && error.location === "/?shared=true"
    )
    assert.equal(state.rows.bookmark[0].url, "https://shared.example.com")
  })

  test("share target redirects when the url is missing or the user is signed out", async () => {
    await assert.rejects(
      async () => bookmarksShareApi.POST(makeEvent({ request: formRequest({}) })),
      (error) => error.location === "/?shared=missing-url"
    )
    await assert.rejects(
      async () =>
        bookmarksShareApi.POST(
          makeEvent({ userId: null, request: formRequest({ link: "https://a.com" }) })
        ),
      (error) => error.location.startsWith("/login")
    )
    await assert.rejects(
      async () => bookmarksShareApi.GET(makeEvent()),
      (error) => error.location === "/?shared=method-not-supported"
    )
  })

  test("read lists the signed-in user's active bookmarks with flattened tags", async () => {
    const tag = seed("tag", { name: "dev", userId: USER })
    seed("bookmark", { url: "https://a.com", userId: USER, tagIds: [tag.id] })
    seed("bookmark", { url: "https://b.com", userId: USER, archived: true })
    seed("bookmark", { url: "https://c.com", userId: OTHER_USER })
    const response = await bookmarksApi.GET(makeEvent({ url: "http://localhost/api/v1/bookmarks" }))
    const body = await response.json()
    assert.equal(body.count, 1)
    assert.equal(body.data[0].url, "https://a.com")
    assert.deepEqual(
      body.data[0].tags.map((item) => item.name),
      ["dev"]
    )
  })

  test("read supports paging and the archived filter", async () => {
    for (let i = 0; i < 5; i++) seed("bookmark", { url: `https://site${i}.com`, userId: USER })
    seed("bookmark", { url: "https://old.com", userId: USER, archived: true })
    const page = await bookmarksApi.GET(
      makeEvent({ url: "http://localhost/api/v1/bookmarks?skip=2&limit=2" })
    )
    const pageBody = await page.json()
    assert.equal(pageBody.count, 5)
    assert.equal(pageBody.data.length, 2)
    const archived = await bookmarksApi.GET(
      makeEvent({ url: "http://localhost/api/v1/bookmarks?archived=true" })
    )
    assert.equal((await archived.json()).count, 1)
  })

  test("read turns a search query into a full text search", async () => {
    await bookmarksApi.GET(makeEvent({ url: "http://localhost/api/v1/bookmarks?q=svelte%20kit" }))
    const [{ args }] = callsOf("bookmark", "findManyAndCount")
    assert.deepEqual(args.where.OR[0], { title: { search: "svelte & kit" } })
  })

  test("read refuses to load more than 100 items", async () => {
    const response = await bookmarksApi.GET(
      makeEvent({ url: "http://localhost/api/v1/bookmarks?limit=101" })
    )
    assert.equal(response.status, 401)
  })

  test("page load keeps the session for a signed-in user", async () => {
    const result = await bookmarks.load(makeEvent())
    assert.equal(result.session.userId, USER)
  })

  test("update edits title, description and category", async () => {
    const category = seed("category", { name: "Dev", userId: USER })
    const bookmark = seed("bookmark", { url: "https://a.com", title: "Old", userId: USER })
    const result = await act(bookmarks.actions, "saveMetadata", {
      id: bookmark.id,
      title: "New title",
      url: "https://a.com",
      description: "New description",
      category: category.id,
    })
    assert.equal(result.form.message.text, "Bookmark Updated")
    assert.equal(state.rows.bookmark[0].title, "New title")
    assert.equal(state.rows.bookmark[0].desc, "New description")
    assert.equal(state.rows.bookmark[0].categoryId, category.id)
  })

  test("update removes the category when none is selected", async () => {
    const category = seed("category", { name: "Dev", userId: USER })
    const bookmark = seed("bookmark", {
      url: "https://a.com",
      userId: USER,
      categoryId: category.id,
    })
    await act(bookmarks.actions, "saveMetadata", {
      id: bookmark.id,
      title: "Title",
      url: "https://a.com",
    })
    assert.equal(state.rows.bookmark[0].categoryId, null)
  })

  test("update rejects a category owned by another user", async () => {
    const category = seed("category", { name: "Theirs", userId: OTHER_USER })
    const bookmark = seed("bookmark", { url: "https://a.com", title: "Old", userId: USER })
    const result = await act(bookmarks.actions, "saveMetadata", {
      id: bookmark.id,
      title: "New title",
      url: "https://a.com",
      category: category.id,
    })
    assert.equal(result.status, 400)
    assert.equal(state.rows.bookmark[0].title, "Old")
  })

  test("update validates the form", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER })
    const result = await act(bookmarks.actions, "saveMetadata", {
      id: bookmark.id,
      title: "a",
      url: "bad",
    })
    assert.equal(result.status, 400)
  })

  test("update cannot edit another user's bookmark", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", title: "Theirs", userId: OTHER_USER })
    const result = await act(bookmarks.actions, "saveMetadata", {
      id: bookmark.id,
      title: "Hacked",
      url: "https://a.com",
    })
    assert.equal(result.status, 500)
    assert.equal(state.rows.bookmark[0].title, "Theirs")
  })

  test("update requires a signed-in user", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER })
    const result = await act(
      bookmarks.actions,
      "saveMetadata",
      { id: bookmark.id, title: "Title", url: "https://a.com" },
      { userId: null }
    )
    assert.equal(result.status, 401)
  })

  test("archive and unarchive toggle the archived flag", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER })
    const archive = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: { archived: true },
    })
    assert.equal(archive.status, 200)
    assert.equal(state.rows.bookmark[0].archived, true)
    await call(bookmarksApi.PUT, "PUT", { id: bookmark.id, update: { archived: false } })
    assert.equal(state.rows.bookmark[0].archived, false)
  })

  test("pin and unpin toggle the pinned flag and order pinned bookmarks first", async () => {
    const older = seed("bookmark", {
      url: "https://older.com",
      userId: USER,
      createdAt: new Date("2026-01-01T00:00:00Z"),
    })
    seed("bookmark", {
      url: "https://newer.com",
      userId: USER,
      createdAt: new Date("2026-01-02T00:00:00Z"),
    })

    const pinRes = await call(bookmarksApi.PUT, "PUT", {
      id: older.id,
      update: { pinned: true },
    })
    assert.equal(pinRes.status, 200)
    assert.equal((await pinRes.json()).data.pinned, true)

    const listRes = await bookmarksApi.GET(makeEvent({ url: "http://localhost/api/v1/bookmarks" }))
    const listBody = await listRes.json()
    assert.equal(listBody.data[0].url, "https://older.com")
    assert.equal(listBody.data[1].url, "https://newer.com")

    const unpinRes = await call(bookmarksApi.PUT, "PUT", {
      id: older.id,
      update: { pinned: false },
    })
    assert.equal(unpinRes.status, 200)
    assert.equal((await unpinRes.json()).data.pinned, false)
  })

  test("pin enforces a maximum of 3 pinned bookmarks per user", async () => {
    seed("bookmark", { url: "https://other.com", userId: OTHER_USER, pinned: true })
    const b1 = seed("bookmark", { url: "https://1.com", userId: USER })
    const b2 = seed("bookmark", { url: "https://2.com", userId: USER })
    const b3 = seed("bookmark", { url: "https://3.com", userId: USER })
    const b4 = seed("bookmark", { url: "https://4.com", userId: USER })

    for (const bookmark of [b1, b2, b3]) {
      const res = await call(bookmarksApi.PUT, "PUT", {
        id: bookmark.id,
        update: { pinned: true },
      })
      assert.equal(res.status, 200)
    }

    const fourth = await call(bookmarksApi.PUT, "PUT", {
      id: b4.id,
      update: { pinned: true },
    })
    assert.equal(fourth.status, 400)
    assert.equal(state.rows.bookmark.find((b) => b.id === b4.id).pinned, false)

    // Unpinning one frees a slot for the 4th bookmark
    const unpin = await call(bookmarksApi.PUT, "PUT", {
      id: b1.id,
      update: { pinned: false },
    })
    assert.equal(unpin.status, 200)

    const retryFourth = await call(bookmarksApi.PUT, "PUT", {
      id: b4.id,
      update: { pinned: true },
    })
    assert.equal(retryFourth.status, 200)
    assert.equal(state.rows.bookmark.find((b) => b.id === b4.id).pinned, true)
  })

  test("archiving a pinned bookmark automatically unpins it and archived bookmarks cannot be pinned", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER, pinned: true })
    const archiveRes = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: { archived: true },
    })
    assert.equal(archiveRes.status, 200)
    assert.equal(state.rows.bookmark[0].archived, true)
    assert.equal(state.rows.bookmark[0].pinned, false)

    const pinArchivedRes = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: { pinned: true },
    })
    assert.equal(pinArchivedRes.status, 400)
    assert.equal(state.rows.bookmark[0].pinned, false)
  })

  test("archive rejects malformed input, empty updates, and other users' bookmarks", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: OTHER_USER })
    const malformed = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: { title: "x" },
    })
    assert.equal(malformed.status, 400)
    const emptyUpdate = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: {},
    })
    assert.equal(emptyUpdate.status, 400)
    const foreign = await call(bookmarksApi.PUT, "PUT", {
      id: bookmark.id,
      update: { archived: true },
    })
    assert.equal(foreign.status, 401)
    assert.equal(state.rows.bookmark[0].archived, false)
  })

  test("delete removes the bookmark", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: USER })
    const result = await act(bookmarks.actions, "deleteBookmark", { bookmarkId: bookmark.id })
    assert.equal(result.type, "success")
    assert.equal(state.rows.bookmark.length, 0)
  })

  test("delete requires a bookmark id", async () => {
    const result = await act(bookmarks.actions, "deleteBookmark", {})
    assert.equal(result.status, 400)
  })

  test("delete cannot remove another user's bookmark", async () => {
    const bookmark = seed("bookmark", { url: "https://a.com", userId: OTHER_USER })
    await assert.rejects(act(bookmarks.actions, "deleteBookmark", { bookmarkId: bookmark.id }))
    assert.equal(state.rows.bookmark.length, 1)
  })

  test("search index and unsupported methods", async () => {
    const response = await bookmarksApi.fallback(
      makeEvent({ request: new Request("http://localhost/", { method: "PATCH" }) })
    )
    assert.equal(response.status, 405)
  })
})
