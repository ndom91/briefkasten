import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  OTHER_USER,
  USER,
  act,
  call,
  makeEvent,
  resetDb,
  route,
  seed,
  state,
} from "./helpers/crud-harness.mjs"

const tags = await route("routes/(dashboard)/tags/+page.server.ts")
const tagsApi = await route("routes/api/v1/tags/+server.ts")

beforeEach(resetDb)

// --- Tags: create, read, update (API), delete ---

const TAG_CREATE_BUG =
  "BUG: createTag parses { name } with TagCreateOneSchema, which requires { data: {...} }, so it always fails with 500"

describe("tags", () => {
  test("create adds a tag for the signed-in user", { todo: TAG_CREATE_BUG }, async () => {
    const result = await act(tags.actions, "createTag", { name: "svelte" })
    assert.equal(result.type, "success")
    assert.deepEqual(
      state.rows.tag.map(({ name, userId }) => ({ name, userId })),
      [{ name: "svelte", userId: USER }]
    )
  })

  test("create rejects a duplicate tag for the same user", { todo: TAG_CREATE_BUG }, async () => {
    seed("tag", { name: "svelte", userId: USER })
    const result = await act(tags.actions, "createTag", { name: "svelte" })
    assert.equal(result.status, 500)
    assert.equal(state.rows.tag.length, 1)
  })

  test("read returns only the tags of the signed-in user", async () => {
    seed("tag", { name: "mine", userId: USER })
    seed("tag", { name: "theirs", userId: OTHER_USER })
    const result = await tags.load(makeEvent())
    assert.deepEqual(
      result.tags.map((tag) => tag.name),
      ["mine"]
    )
  })

  test("update renames a tag through the API", async () => {
    const tag = seed("tag", { name: "old", userId: USER })
    const response = await call(tagsApi.PUT, "PUT", { data: { id: tag.id, name: "new" } })
    assert.equal(response.status, 200)
    assert.equal((await response.json()).data.name, "new")
    assert.equal(state.rows.tag[0].name, "new")
  })

  test("update cannot rename another user's tag", async () => {
    const tag = seed("tag", { name: "theirs", userId: OTHER_USER })
    const response = await call(tagsApi.PUT, "PUT", { data: { id: tag.id, name: "hacked" } })
    assert.equal(response.status, 401)
    assert.equal(state.rows.tag[0].name, "theirs")
  })

  test("delete removes the tag through the form action", async () => {
    const tag = seed("tag", { name: "old", userId: USER })
    const result = await act(tags.actions, "deleteTag", { id: tag.id })
    assert.equal(result.type, "success")
    assert.equal(state.rows.tag.length, 0)
  })

  test("delete requires a tag id", async () => {
    const result = await act(tags.actions, "deleteTag", {})
    assert.equal(result.status, 401)
  })

  test("delete removes the tag through the API", async () => {
    const tag = seed("tag", { name: "old", userId: USER })
    const response = await call(tagsApi.DELETE, "DELETE", { data: { id: tag.id } })
    assert.equal(response.status, 200)
    assert.equal(state.rows.tag.length, 0)
  })

  test("unsupported methods return 405", async () => {
    const response = await tagsApi.fallback(
      makeEvent({ request: new Request("http://localhost/", { method: "PATCH" }) })
    )
    assert.equal(response.status, 405)
  })

  test.todo("update tag from the UI (edit button is still a TODO)")
})
