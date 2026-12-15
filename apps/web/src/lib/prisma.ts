import { PrismaPg } from "@prisma/adapter-pg"
import { env } from "$env/dynamic/private"
import { Prisma, PrismaClient } from "../prisma-client/client.js"

const createPrismaClient = () => {
  const adapter = new PrismaPg({ connectionString: env.DATABASE_URL })

  return new PrismaClient({ adapter }).$extends({
    name: "findManyAndCount",
    model: {
      $allModels: {
        /**
         * Find and return items and total available count
         */
        async findManyAndCount<Model, Args>(
          this: Model,
          args: Prisma.Args<Model, "findMany">
        ): Promise<[Prisma.Result<Model, Args, "findMany">, number]> {
          const context = Prisma.getExtensionContext(this) as unknown as {
            findMany: (findArgs: Prisma.Args<Model, "findMany">) => Promise<unknown>
            count: (countArgs: { where?: unknown }) => Promise<number>
          }

          return Promise.all([
            context.findMany(args),
            context.count({ where: (args as { where?: unknown } | undefined)?.where }),
          ]) as Promise<[Prisma.Result<Model, Args, "findMany">, number]>
        },
      },
    },
  })
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>

const globalForPrisma = globalThis as unknown as {
  __briefkastenPrisma?: ExtendedPrismaClient
}

const db = globalForPrisma.__briefkastenPrisma ?? createPrismaClient()
globalForPrisma.__briefkastenPrisma = db

export { db }
