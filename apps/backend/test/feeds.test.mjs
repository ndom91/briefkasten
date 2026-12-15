import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  OTHER_USER,
  USER,
  WORKER_URL,
  act,
  call,
  callsOf,
  db,
  makeEvent,
  resetDb,
  route,
  seed,
  state,
} from "./helpers/crud-harness.mjs"

const settings = await route("routes/(dashboard)/settings/+page.server.ts")
const home = await route("routes/(dashboard)/+page.server.ts")
const feedsApi = await route("routes/api/v1/feeds/+server.ts")
const markAllReadApi = await route("routes/api/v1/feeds/mark-all-read/+server.ts")

beforeEach(resetDb)

// --- Feeds: create (queue), read, update (read/unread), delete ---

describe("feeds", () => {
  const entry = (data) =>
    seed("feedEntry", { title: "Post", userId: USER, feedId: "feed-1", ...data })

  test("add feed queues the feed on the worker", async () => {
    const workerCalls = []
    const fetch = async (url, init) => {
      workerCalls.push({ url, body: JSON.parse(init.body) })
      return new Response("{}")
    }
    const result = await act(
      settings.actions,
      "addFeed",
      { feedUrl: "https://example.com/rss.xml" },
      { fetch }
    )
    assert.deepEqual(result, { type: "success", message: "Feed queued" })
    assert.deepEqual(workerCalls, [
      { url: `${WORKER_URL}/v1/feed`, body: { feedUrl: "https://example.com/rss.xml" } },
    ])
  })

  test("add feed reports a failure when the worker rejects it", async () => {
    const fetch = async () => new Response("nope", { status: 500 })
    const result = await act(
      settings.actions,
      "addFeed",
      { feedUrl: "https://example.com/rss.xml" },
      { fetch }
    )
    assert.equal(result.status, 500)
  })

  test("add feed reports a failure when the worker is unreachable", async () => {
    const fetch = async () => {
      throw new Error("offline")
    }
    const result = await act(
      settings.actions,
      "addFeed",
      { feedUrl: "https://example.com/rss.xml" },
      { fetch }
    )
    assert.equal(result.status, 500)
  })

  test("add feed requires a signed-in user", async () => {
    const result = await act(
      settings.actions,
      "addFeed",
      { feedUrl: "https://a.com/rss" },
      { userId: null }
    )
    assert.equal(result.status, 401)
  })

  test("read lists feed entries of the signed-in user", async () => {
    entry({ title: "Mine" })
    entry({ title: "Theirs", userId: OTHER_USER })
    const response = await feedsApi.GET(makeEvent({ url: "http://localhost/api/v1/feeds" }))
    const body = await response.json()
    assert.equal(body.count, 1)
    assert.equal(body.data[0].title, "Mine")
  })

  test("read supports paging and refuses more than 100 items", async () => {
    for (let i = 0; i < 4; i++) entry({ title: `Post ${i}` })
    const page = await feedsApi.GET(
      makeEvent({ url: "http://localhost/api/v1/feeds?skip=1&limit=2" })
    )
    const body = await page.json()
    assert.equal(body.count, 4)
    assert.equal(body.data.length, 2)
    const tooMany = await feedsApi.GET(
      makeEvent({ url: "http://localhost/api/v1/feeds?limit=101" })
    )
    assert.equal(tooMany.status, 401)
  })

  test("read turns a search query into a full text search", async () => {
    await feedsApi.GET(makeEvent({ url: "http://localhost/api/v1/feeds?q=hello%20world" }))
    const [{ args }] = callsOf("feedEntry", "findManyAndCount")
    assert.deepEqual(args.where.OR[0], { title: { search: "hello & world" } })
  })

  test("home lists only unread entries", async () => {
    entry({ title: "Unread" })
    entry({ title: "Read", unread: false })
    const result = await home.load(makeEvent())
    assert.equal(result.feedEntries.count, 1)
    assert.equal(result.feedEntries.data[0].title, "Unread")
  })

  test("home falls back to an empty list when the query fails", async () => {
    const original = db.feedEntry.findManyAndCount
    db.feedEntry.findManyAndCount = async () => {
      throw new Error("db down")
    }
    try {
      const result = await home.load(makeEvent())
      assert.deepEqual(result.feedEntries, { data: [], count: 0 })
    } finally {
      db.feedEntry.findManyAndCount = original
    }
  })

  test("update marks an entry as read and back to unread", async () => {
    const item = entry({})
    const read = await call(feedsApi.PUT, "PUT", { feedEntry: { id: item.id, unread: false } })
    assert.equal(read.status, 200)
    assert.equal(state.rows.feedEntry[0].unread, false)
    await call(feedsApi.PUT, "PUT", { feedEntry: { id: item.id, unread: true } })
    assert.equal(state.rows.feedEntry[0].unread, true)
  })

  test("update cannot change another user's entry", async () => {
    const item = entry({ userId: OTHER_USER })
    const response = await call(feedsApi.PUT, "PUT", { feedEntry: { id: item.id, unread: false } })
    assert.equal(response.status, 401)
    assert.equal(state.rows.feedEntry[0].unread, true)
  })

  test("mark all read only touches the chosen feed of the signed-in user", async () => {
    entry({ feedId: "feed-1" })
    entry({ feedId: "feed-1" })
    entry({ feedId: "feed-2" })
    entry({ feedId: "feed-1", userId: OTHER_USER })
    const response = await call(markAllReadApi.POST, "POST", { feedId: "feed-1" })
    assert.equal((await response.json()).data.count, 2)
    const unread = state.rows.feedEntry.filter((item) => item.unread)
    assert.deepEqual(
      unread.map((item) => [item.feedId, item.userId]),
      [
        ["feed-2", USER],
        ["feed-1", OTHER_USER],
      ]
    )
  })

  test("delete removes the feed", async () => {
    const feed = seed("feed", { name: "Blog", url: "https://a.com/rss", userId: USER })
    const result = await act(settings.actions, "deleteFeed", { feedId: feed.id })
    assert.equal(result.type, "success")
    assert.equal(state.rows.feed.length, 0)
  })

  test("delete cannot remove another user's feed", async () => {
    const feed = seed("feed", { name: "Blog", url: "https://a.com/rss", userId: OTHER_USER })
    await assert.rejects(act(settings.actions, "deleteFeed", { feedId: feed.id }))
    assert.equal(state.rows.feed.length, 1)
  })

  test.todo("update feed (edit button is still a TODO in settings)")
})
