import assert from "node:assert/strict"
import { beforeEach, describe, test } from "node:test"
import {
  OTHER_USER,
  USER,
  act,
  makeEvent,
  resetDb,
  route,
  seed,
  state,
} from "./helpers/crud-harness.mjs"

const categories = await route("routes/(dashboard)/categories/+page.server.ts")

beforeEach(resetDb)

// --- Categories: create, read, delete (update is not implemented in the UI) ---

describe("categories", () => {
  test("create adds a category for the signed-in user", async () => {
    const result = await act(categories.actions, "createCategory", {
      name: "Reading",
      description: "Long reads",
    })
    assert.equal(result.type, "success")
    assert.equal(result.message, "Category Created")
    assert.deepEqual(
      state.rows.category.map(({ name, description, userId }) => ({ name, description, userId })),
      [{ name: "Reading", description: "Long reads", userId: USER }]
    )
  })

  test("create rejects a duplicate name for the same user", async () => {
    seed("category", { name: "Reading", userId: USER })
    const result = await act(categories.actions, "createCategory", { name: "Reading" })
    assert.equal(result.status, 500)
    assert.equal(state.rows.category.length, 1)
  })

  test("create allows the same name for a different user", async () => {
    seed("category", { name: "Reading", userId: OTHER_USER })
    const result = await act(categories.actions, "createCategory", { name: "Reading" })
    assert.equal(result.type, "success")
    assert.equal(state.rows.category.length, 2)
  })

  test("create without a name fails and stores nothing", async () => {
    const result = await act(categories.actions, "createCategory", { description: "no name" })
    assert.equal(result.status, 500)
    assert.equal(state.rows.category.length, 0)
  })

  test("read returns only the categories of the signed-in user", async () => {
    seed("category", { name: "Mine", userId: USER })
    seed("category", { name: "Theirs", userId: OTHER_USER })
    const result = await categories.load(makeEvent())
    assert.deepEqual(
      result.categories.map((category) => category.name),
      ["Mine"]
    )
  })

  test("delete removes the category", async () => {
    const category = seed("category", { name: "Old", userId: USER })
    const result = await act(categories.actions, "deleteCategory", { id: category.id })
    assert.equal(result.type, "success")
    assert.equal(state.rows.category.length, 0)
  })

  test("delete requires a category id", async () => {
    const result = await act(categories.actions, "deleteCategory", {})
    assert.equal(result.status, 401)
  })

  test("delete cannot remove another user's category", async () => {
    const category = seed("category", { name: "Theirs", userId: OTHER_USER })
    const result = await act(categories.actions, "deleteCategory", { id: category.id })
    assert.equal(result.status, 500)
    assert.equal(state.rows.category.length, 1)
  })

  test.todo("update category (edit button is still a TODO in the UI)")
})
