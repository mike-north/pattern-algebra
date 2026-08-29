import { compileCharacterAutomaton } from '../language'
import type { CharacterAutomaton } from '../types/language'
import type { CompiledRegexPattern, RegexCompileOptions, RegexDirectCompileOptions, RegexPattern } from '../types/regex'
import { RegexPatternError } from '../types/regex'
import { parseRegex, type RegexInput } from './parser'

/**
 * Compile a parsed regular expression into a character-level language.
 *
 * A direct `string | RegExp` overload is also provided as a convenience; the
 * parsed form is the canonical API and keeps validation reusable by callers
 * that want to inspect or cache patterns before compilation.
 *
 * @param pattern - Parsed regex pattern, or a regex input for the convenience overload.
 * @param options - Automaton limits, plus parse options for direct inputs.
 * @returns A compiled raw-string regex pattern.
 * @throws RegexPatternError when the backend cannot represent the validated pattern.
 * @public
 */
export function compileRegex(pattern: RegexPattern, options?: RegexCompileOptions): CompiledRegexPattern
/**
 * Parse and compile a regex source or native RegExp in one step.
 * @param input - Regex source text or native RegExp to validate and compile.
 * @param options - Parse boundary, flags, and automaton-limit options.
 * @returns A compiled raw-string regex pattern.
 * @throws RegexPatternError when the input is malformed or unsupported.
 * @public
 */
export function compileRegex(input: RegexInput, options?: RegexDirectCompileOptions): CompiledRegexPattern
export function compileRegex(
  patternOrInput: RegexPattern | RegexInput,
  options: RegexDirectCompileOptions = {},
): CompiledRegexPattern {
  // RegexPattern is intentionally a convenient structural public value, so
  // compilation must re-run the parser boundary instead of trusting that an
  // object came from parseRegex. This keeps unsupported syntax fail-closed.
  const pattern = isRegexPattern(patternOrInput)
    ? parseRegex(patternOrInput.source, { flags: patternOrInput.flags, matchMode: patternOrInput.matchMode })
    : parseRegex(patternOrInput, options)
  const hasStartAnchor = pattern.source.startsWith('^')
  const hasEndAnchor = endsWithUnescaped(pattern.source, '$')
  const backendSource = pattern.source.slice(hasStartAnchor ? 1 : 0, hasEndAnchor ? -1 : undefined)
  // Prefix/suffix search wrappers must apply to the whole expression. Without
  // grouping, `a|b` would be assembled as `prefix a|b suffix`, making only the
  // first alternative searchable and changing the language of the second.
  const wrappedBackendSource =
    pattern.matchMode === 'search' && (!hasStartAnchor || !hasEndAnchor) ? `(?:${backendSource})` : backendSource

  let language: CharacterAutomaton
  try {
    language = compileCharacterAutomaton(wrappedBackendSource, {
      flags: pattern.flags,
      allowPrefix: pattern.matchMode === 'search' && !hasStartAnchor,
      allowSuffix: pattern.matchMode === 'search' && !hasEndAnchor,
      maxStates: options.maxStates,
    })
  } catch (error) {
    if (error instanceof RegexPatternError) throw error

    // Preserve backend resource-limit errors and their structured metadata.
    if (isStructuredError(error)) {
      const code = error.code
      if (code === 'DFA_STATE_LIMIT' || code === 'UNSAFE_REGEX') throw error
    }

    const message = error instanceof Error ? error.message : 'Regular expression cannot be compiled'
    const code = /word.?bound|assert|lookaround/i.test(message) ? 'BANNED_FEATURE' : 'INVALID_REGEX'
    throw new RegexPatternError(code, message)
  }

  return {
    source: pattern.source,
    flags: pattern.flags,
    matchMode: pattern.matchMode,
    domain: 'string',
    syntax: 'regex',
    language,
  }
}

function isRegexPattern(value: RegexPattern | RegexInput): value is RegexPattern {
  return typeof value === 'object' && !(value instanceof RegExp) && 'source' in value && 'matchMode' in value
}

function isStructuredError(value: unknown): value is { readonly code: string } {
  return typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'string'
}

/** Distinguish a terminal anchor from an escaped literal dollar sign. */
function endsWithUnescaped(source: string, character: string): boolean {
  if (!source.endsWith(character)) return false

  let precedingSlashes = 0
  for (let index = source.length - 2; index >= 0 && source[index] === '\\'; index--) {
    precedingSlashes++
  }
  return precedingSlashes % 2 === 0
}
