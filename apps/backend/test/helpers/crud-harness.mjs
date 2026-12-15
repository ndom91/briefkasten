import { register } from "node:module"
import path from "node:path"
import { pathToFileURL } from "node:url"

export const WORKER_URL = "http://worker.test"
const webSrc = `${pathToFileURL(path.resolve(import.meta.dirname, "../../../web/src")).href}/`

// --- In-memory fake of the Prisma client used by the SvelteKit handlers ---

export const state = { rows: {}, calls: [], seq: 0 }
const MODELS = ["category", "tag", "bookmark", "feed", "feedEntry", "user"]
const UNIQUE = {
  category: ["name", "userId"],
  tag: ["name", "userId"],
  bookmark: ["url", "userId"],
  feed: ["url", "userId"],
}

const nextId = () => `c${String(++state.seq).padStart(24, "0")}`

const matches = (row, where = {}) =>
  Object.entries(where).every(([key, cond]) => {
    if (key === "OR") return true
    if (cond && typeof cond === "object" && !(cond instanceof Date)) {
      return "in" in cond ? cond.in.includes(row[key]) : true
    }
    return row[key] === cond
  })

const prismaError = (code, message) => Object.assign(new Error(message), { code })

const includeBookmark = (row) => ({
  ...row,
  category: state.rows.category.find((category) => category.id === row.categoryId) ?? null,
  tags: row.tagIds.map((id) => ({ tag: state.rows.tag.find((tag) => tag.id === id) })),
})

const applyBookmarkData = (row, data) => {
  for (const key of ["title", "desc", "url", "image", "archived", "pinned", "metadata", "userId"]) {
    if (key in data) row[key] = data[key]
  }
  if (data.user?.connect) row.userId = data.user.connect.id
  if (data.category?.connect) row.categoryId = data.category.connect.id
  if (data.category?.disconnect) row.categoryId = null
  if ("categoryId" in data) row.categoryId = data.categoryId
  if (data.tags?.deleteMany) row.tagIds = []
  for (const item of data.tags?.connectOrCreate ?? []) row.tagIds.push(item.create.tag.connect.id)
  for (const item of data.tags?.create ?? []) {
    const { id, name_userId: byName } = item.tag.connect
    const tag = id
      ? { id }
      : state.rows.tag.find((t) => t.name === byName.name && t.userId === byName.userId)
    row.tagIds.push(tag.id)
  }
}

const sortRows = (list, orderBy) => {
  if (!orderBy) return list
  const clauses = Array.isArray(orderBy) ? orderBy : [orderBy]
  return [...list].sort((a, b) => {
    for (const clause of clauses) {
      const [[field, dir]] = Object.entries(clause)
      const rawA = a[field]
      const rawB = b[field]
      const diff =
        typeof rawA === "string" || typeof rawB === "string"
          ? String(rawA ?? "").localeCompare(String(rawB ?? ""))
          : (rawA instanceof Date ? rawA.getTime() : Number(rawA ?? 0)) -
            (rawB instanceof Date ? rawB.getTime() : Number(rawB ?? 0))
      if (diff !== 0) return dir === "desc" ? -diff : diff
    }
    return 0
  })
}

const makeModel = (name) => {
  const rows = () => state.rows[name]
  const log = (op, args) => state.calls.push({ model: name, op, args })
  const isBookmark = name === "bookmark"
  const out = (row) => (isBookmark ? includeBookmark(row) : row)

  const create = (data) => {
    const keys = UNIQUE[name]
    if (keys && rows().some((row) => keys.every((key) => row[key] === data[key]))) {
      throw prismaError("P2002", "Unique constraint failed")
    }
    const row = {
      id: nextId(),
      archived: false,
      pinned: false,
      unread: true,
      ...(isBookmark ? { tagIds: [] } : {}),
    }
    if (isBookmark) applyBookmarkData(row, data)
    else Object.assign(row, data)
    rows().push(row)
    return row
  }

  return {
    findMany: async (args = {}) => (
      log("findMany", args),
      sortRows(
        rows().filter((row) => matches(row, args.where)),
        args.orderBy
      )
    ),
    findFirst: async (args = {}) => (
      log("findFirst", args),
      rows().find((row) => matches(row, args.where)) ?? null
    ),
    count: async (args = {}) => (
      log("count", args),
      rows().filter((row) => matches(row, args.where)).length
    ),
    findManyAndCount: async (args = {}) => {
      log("findManyAndCount", args)
      const found = sortRows(
        rows().filter((row) => matches(row, args.where)),
        args.orderBy
      )
      const skip = args.skip ?? 0
      return [found.slice(skip, skip + (args.take ?? found.length)).map(out), found.length]
    },
    create: async (args) => (log("create", args), out(create(args.data))),
    createMany: async (args) => {
      log("createMany", args)
      for (const data of args.data) {
        try {
          create(data)
        } catch (error) {
          if (!args.skipDuplicates) throw error
        }
      }
      return { count: args.data.length }
    },
    upsert: async (args) => {
      log("upsert", args)
      const { url, userId } = args.where.url_userId
      const existing = rows().find((row) => row.url === url && row.userId === userId)
      if (existing) {
        applyBookmarkData(existing, args.update)
        return out(existing)
      }
      return out(create(args.create))
    },
    update: async (args) => {
      log("update", args)
      const row = rows().find((item) => matches(item, args.where))
      if (!row) throw prismaError("P2025", "Record to update not found")
      if (isBookmark) applyBookmarkData(row, args.data)
      else Object.assign(row, args.data)
      return out(row)
    },
    updateMany: async (args) => {
      log("updateMany", args)
      const found = rows().filter((row) => matches(row, args.where))
      for (const row of found) Object.assign(row, args.data)
      return { count: found.length }
    },
    delete: async (args) => {
      log("delete", args)
      const index = rows().findIndex((row) => matches(row, args.where))
      if (index === -1) throw prismaError("P2025", "Record to delete does not exist")
      return rows().splice(index, 1)[0]
    },
  }
}

export const db = Object.fromEntries(MODELS.map((name) => [name, makeModel(name)]))

export const resetDb = () => {
  for (const name of MODELS) state.rows[name] = []
  state.calls = []
  state.seq = 0
  console.error = quiet
  if (globalThis.__crud?.featureFlags) {
    Object.assign(globalThis.__crud.featureFlags, DEFAULT_TEST_FEATURE_FLAGS)
  }
}

export const seed = (model, data) => {
  const row = {
    id: nextId(),
    archived: false,
    pinned: false,
    unread: true,
    ...(model === "bookmark" ? { tagIds: [] } : {}),
    ...data,
  }
  state.rows[model].push(row)
  return row
}

export const callsOf = (model, op) =>
  state.calls.filter((call) => call.model === model && call.op === op)

// --- Resolve SvelteKit aliases and virtual modules so the real handlers can run under node:test ---

const DEFAULT_TEST_FEATURE_FLAGS = {
  THEME_TOGGLE: true,
  PIN_BOOKMARK: true,
  QUICK_ADD: true,
  THEME_NATAL: true,
  THEME_CNY: true,
}

globalThis.__crud = {
  db,
  workerUrl: WORKER_URL,
  featureFlags: { ...DEFAULT_TEST_FEATURE_FLAGS },
  fetchBookmarkMetadata: async (url) => ({
    metadata: { title: "Fetched title", description: "Fetched description", url },
  }),
}

export const setFeatureFlags = (overrides) => {
  Object.assign(globalThis.__crud.featureFlags, overrides)
}

const hookSource = `
const webSrc = ${JSON.stringify(webSrc)}
const stub = (source) => ({
  url: "data:text/javascript," + encodeURIComponent(source),
  shortCircuit: true,
})
const stubs = {
  "$lib/prisma": "export const db = globalThis.__crud.db",
  "$/lib/prisma": "export const db = globalThis.__crud.db",
  "$lib/server/fetchBookmarkMetadata":
    "export const fetchBookmarkMetadata = (url) => globalThis.__crud.fetchBookmarkMetadata(url)",
  "$env/static/public": "export const PUBLIC_WORKER_URL = globalThis.__crud.workerUrl",
  "virtual:feature-flags":
    "export const featureFlags = new Proxy({}, { get: (_, prop) => globalThis.__crud.featureFlags[prop] }); export default featureFlags",
}
const appStub = \`
const noop = () => {}
const store = { subscribe: (run) => (run({}), noop) }
export const browser = false, dev = false, building = false, version = "test"
export const page = store, navigating = store, updated = store
export const beforeNavigate = noop, afterNavigate = noop, onNavigate = noop
export const goto = async () => {}, invalidate = async () => {}, invalidateAll = async () => {}
export const applyAction = async () => {}, deserialize = (value) => value
export const enhance = () => ({ destroy: noop })
export const getRequestEvent = () => ({})
\`
const aliases = [
  ["$schemas/", "lib/schemas/"],
  ["$lib/", "lib/"],
  ["$/", ""],
]
export async function resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return stub(stubs[specifier])
  if (specifier.startsWith("$app/")) return stub(appStub)
  for (const [alias, target] of aliases) {
    if (specifier.startsWith(alias)) {
      return nextResolve(webSrc + target + specifier.slice(alias.length), context)
    }
  }
  return nextResolve(specifier, context)
}
export async function load(url, context, nextLoad) {
  if (url.endsWith(".svelte")) {
    return { format: "module", source: "export default {}", shortCircuit: true }
  }
  return nextLoad(url, context)
}
`
register(`data:text/javascript,${encodeURIComponent(hookSource)}`, import.meta.url)

export const route = (file) => import(new URL(file, webSrc).href)

// --- Request helpers ---

export const USER = "user-1"
export const OTHER_USER = "user-2"
export const quiet = () => {}

export const makeEvent = ({ userId = USER, request, url = "http://localhost/", fetch } = {}) => ({
  locals: userId ? { session: { userId }, user: { id: userId } } : {},
  request: request ?? new Request("http://localhost/"),
  url: new URL(url),
  fetch: fetch ?? (async () => new Response("{}")),
  depends: quiet,
})

export const formRequest = (fields) => {
  const body = new FormData()
  for (const [key, value] of Object.entries(fields)) body.append(key, value)
  return new Request("http://localhost/", { method: "POST", body })
}

export const jsonRequest = (method, payload) =>
  new Request("http://localhost/api", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  })

export const act = (actions, name, fields, options = {}) =>
  actions[name](makeEvent({ ...options, request: formRequest(fields) }))

export const call = (handler, method, payload, options = {}) =>
  handler(makeEvent({ ...options, request: jsonRequest(method, payload) }))
