import { execSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { sveltekit } from "@sveltejs/kit/vite"
import tailwindcss from "@tailwindcss/vite"
import { defineConfig, type Plugin, type Rollup } from "vite"
import devtoolsJson from "vite-plugin-devtools-json"
import { DEFAULT_FEATURE_FLAGS, parseFeatureFlagsYaml } from "./src/lib/feature-flags-parser"

const FEATURE_FLAGS_VIRTUAL_ID = "virtual:feature-flags"
const FEATURE_FLAGS_RESOLVED_ID = `\0${FEATURE_FLAGS_VIRTUAL_ID}`

function featureFlagsPlugin(): Plugin {
  const flagsPath = resolve(import.meta.dirname, "../../feature-flags.yml")

  const loadFlags = () => {
    if (!existsSync(flagsPath)) {
      return { ...DEFAULT_FEATURE_FLAGS }
    }
    return parseFeatureFlagsYaml(readFileSync(flagsPath, "utf8"))
  }

  return {
    name: "feature-flags-yaml",
    buildStart() {
      if (existsSync(flagsPath)) {
        this.addWatchFile(flagsPath)
      }
    },
    resolveId(id) {
      if (id === FEATURE_FLAGS_VIRTUAL_ID) {
        return FEATURE_FLAGS_RESOLVED_ID
      }
    },
    load(id) {
      if (id === FEATURE_FLAGS_RESOLVED_ID) {
        const flags = loadFlags()
        return `export const featureFlags = Object.freeze(${JSON.stringify(flags)})\nexport default featureFlags\n`
      }
    },
    configureServer(server) {
      server.watcher.add(flagsPath)
      const onFileEvent = (changedPath: string) => {
        if (resolve(changedPath) !== flagsPath) return
        for (const environment of Object.values(server.environments)) {
          const mod = environment.moduleGraph.getModuleById(FEATURE_FLAGS_RESOLVED_ID)
          if (mod) {
            environment.moduleGraph.invalidateModule(mod)
          }
        }
        server.ws.send({ type: "full-reload" })
      }
      server.watcher.on("change", onFileEvent)
      server.watcher.on("add", onFileEvent)
      server.watcher.on("unlink", onFileEvent)
    },
  }
}

function bumpManifestPlugin() {
  return {
    name: "bump-manifest",
    outputOptions(options: Rollup.OutputOptions) {
      const cwd = import.meta.dirname
      const version = execSync("git rev-parse HEAD").toString().trim().substring(0, 7)
      const manifestPath = join(cwd, "static", "manifest.webmanifest")
      const contentsStr = readFileSync(manifestPath).toString()
      const contents = JSON.parse(contentsStr)

      contents.id = `briefkasten-${version}`
      writeFileSync(manifestPath, `${JSON.stringify(contents, null, 2)}\n`)
      return options
    },
  }
}

export default defineConfig({
  plugins: [featureFlagsPlugin(), sveltekit(), tailwindcss(), devtoolsJson()],
  server: { host: "0.0.0.0" },
  build: {
    rollupOptions: { plugins: [bumpManifestPlugin()] },
  },
})
