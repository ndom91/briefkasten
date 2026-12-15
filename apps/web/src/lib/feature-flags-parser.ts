export const DEFAULT_FEATURE_FLAGS = {
  THEME_TOGGLE: true,
  PIN_BOOKMARK: true,
  QUICK_ADD: true,
  THEME_NATAL: true,
  THEME_CNY: true,
} as const

export type FeatureFlagKey = keyof typeof DEFAULT_FEATURE_FLAGS
export type FeatureFlags = Record<FeatureFlagKey, boolean>

const KNOWN_FLAG_KEYS = new Set<string>(Object.keys(DEFAULT_FEATURE_FLAGS))

const stripInlineComment = (value: string): string => {
  let quote: '"' | "'" | null = null
  for (let i = 0; i < value.length; i++) {
    const ch = value[i]
    if (quote) {
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === "#" && (i === 0 || /\s/.test(value[i - 1] ?? ""))) {
      return value.slice(0, i).trim()
    }
  }
  return value.trim()
}

const parseBooleanLiteral = (rawValue: string, key: string, lineNumber: number): boolean => {
  const cleaned = stripInlineComment(rawValue)
  const unquoted =
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
      ? cleaned.slice(1, -1).trim()
      : cleaned

  const normalized = unquoted.toLowerCase()
  if (normalized === "true") return true
  if (normalized === "false") return false

  throw new Error(
    `Invalid boolean value for feature flag "${key}" on line ${lineNumber}: "${rawValue.trim()}". Expected true or false.`
  )
}

export const parseFeatureFlagsYaml = (content: string): FeatureFlags => {
  const flags: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS }
  const lines = content.split(/\r?\n/)

  for (let index = 0; index < lines.length; index++) {
    const lineNumber = index + 1
    const trimmed = (lines[index] ?? "").trim()

    if (!trimmed || trimmed.startsWith("#") || trimmed === "---" || trimmed === "...") {
      continue
    }

    const separatorIndex = trimmed.indexOf(":")
    if (separatorIndex === -1) {
      throw new Error(
        `Invalid YAML syntax in feature-flags.yml on line ${lineNumber}: "${trimmed}"`
      )
    }

    const key = trimmed.slice(0, separatorIndex).trim()
    const rawValue = trimmed.slice(separatorIndex + 1).trim()

    if (!key) {
      throw new Error(`Missing feature flag key in feature-flags.yml on line ${lineNumber}`)
    }

    const parsedValue = parseBooleanLiteral(rawValue, key, lineNumber)
    if (KNOWN_FLAG_KEYS.has(key)) {
      flags[key as FeatureFlagKey] = parsedValue
    }
  }

  return flags
}
