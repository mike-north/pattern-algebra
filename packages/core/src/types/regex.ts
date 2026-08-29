import type { CharacterAutomaton } from './language'
import type { PatternErrorCode } from './errors'

/** Matching boundary behavior for a raw-string regular expression. */
export type RegexMatchMode = 'search' | 'full'

/** Options used while parsing a regular-expression source. */
export interface RegexParseOptions {
  /** JavaScript flags to apply to a string source. Only `i` and `s` are supported. */
  readonly flags?: string
  /** Whether the expression may match a substring or must consume the complete input. */
  readonly matchMode?: RegexMatchMode
}

/** A validated regular-expression source ready for compilation. */
export interface RegexPattern {
  /** The expression source without delimiters. */
  readonly source: string
  /** The validated supported flags. */
  readonly flags: string
  /** The requested raw-string matching mode. */
  readonly matchMode: RegexMatchMode
}

/** Options used while compiling a parsed regular expression. */
export interface RegexCompileOptions {
  /** Maximum number of character-automaton states to allocate. */
  readonly maxStates?: number
}

/** Parse and automaton options accepted when compiling a regex input directly. @public */
export interface RegexDirectCompileOptions extends RegexCompileOptions, RegexParseOptions {}

/** A compiled regular expression over complete raw strings. */
export interface CompiledRegexPattern {
  /** The original expression source without delimiters. */
  readonly source: string
  /** The validated supported flags. */
  readonly flags: string
  /** The requested raw-string matching mode. */
  readonly matchMode: RegexMatchMode
  /** Identifies the input universe used by string-oriented algebra operations. */
  readonly domain: 'string'
  /** Identifies the source syntax. */
  readonly syntax: 'regex'
  /** Character-level finite automaton used by matching and set operations. */
  readonly language: CharacterAutomaton
}

/** Error thrown for malformed or unsupported regular-expression patterns. */
export class RegexPatternError extends Error {
  /** Stable error category shared with glob validation. */
  readonly code: Extract<PatternErrorCode, 'INVALID_REGEX' | 'BANNED_FEATURE'>
  /** Character offset in the source, when known. */
  readonly position?: number

  /**
   * Create a structured regex validation error.
   *
   * Keeping the code and position on the Error makes invalid public input
   * actionable without requiring callers to parse an error message.
   */
  constructor(code: Extract<PatternErrorCode, 'INVALID_REGEX' | 'BANNED_FEATURE'>, message: string, position?: number) {
    super(message)
    this.name = 'RegexPatternError'
    this.code = code
    this.position = position
  }
}
