import type { Context } from "hono"
import { HTTPException } from "hono/http-exception"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { db } from "../plugins/prisma.js"
import debugFactory from "./log.js"

const debug = debugFactory("backend:auth")

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL,
  trustedOrigins: process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : [],
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
  },
  advanced: {
    useSecureCookies: process.env.BETTER_AUTH_URL?.startsWith("https://") ?? false,
  },
})

export async function getSession(c: Context) {
  const headers = c.req.raw.headers
  let session: Awaited<ReturnType<typeof auth.api.getSession>>
  try {
    session = await auth.api.getSession({
      headers,
      query: { disableCookieCache: true },
    })
  } catch (error) {
    console.error(
      "Better Auth session lookup failed",
      error instanceof Error ? error.name : "UnknownError"
    )
    throw new HTTPException(401, { message: "Unauthorized" })
  }

  if (!session) {
    const { authCookies } = await auth.$context
    const cookieNames = (headers.get("cookie") ?? "")
      .split(";")
      .map((cookie) => cookie.trim().split("=", 1)[0])
    console.warn("Better Auth session rejected", {
      expectedSessionCookiePresent: cookieNames.includes(authCookies.sessionToken.name),
    })
    throw new HTTPException(401, { message: "Unauthorized" })
  }

  debug("Validated Better Auth session", { userId: session.session.userId })
  return session
}

export async function getUserId(c: Context) {
  const session = await getSession(c)
  return session.session.userId
}
