import type { CompiledPattern } from './automaton'
import type { CharacterAutomaton } from './language'
import type { CompiledRegexPattern } from './regex'

/** The input universe in which a compiled language is interpreted. @public */
export type PatternDomain = 'path' | 'string'

/** Set operation that produced a computed language. @public */
export type PatternOperation = 'intersection' | 'union' | 'complement' | 'difference'

/**
 * A compiled language produced by applying set operations to other patterns.
 *
 * Computed languages retain their operand provenance for diagnostics, while
 * their exact automaton remains the only semantic authority.
 *
 * @public
 */
export interface CompiledComputedPattern<TDomain extends PatternDomain = PatternDomain> {
  /** Human-readable synthetic expression describing the operation. */
  readonly source: string

  /** Input universe used for complement and matching behavior. */
  readonly domain: TDomain

  /** Identifies a value produced by set algebra rather than source parsing. */
  readonly syntax: 'computed'

  /** Operation that produced this language. */
  readonly operation: PatternOperation

  /** Direct operands used to produce this language. */
  readonly operands: readonly CompiledLanguage[]

  /** Exact character-level language used by matching and further algebra. */
  readonly language: CharacterAutomaton
}

/** Any path-domain compiled language accepted by {@link matchPath}. @public */
export type CompiledPathLanguage = CompiledPattern | CompiledComputedPattern<'path'>

/** Any string-domain compiled language accepted by {@link matchString}. @public */
export type CompiledStringPattern = CompiledRegexPattern | CompiledComputedPattern<'string'>

/** Any compiled language supported by high-level set operations. @public */
export type CompiledLanguage = CompiledPattern | CompiledRegexPattern | CompiledComputedPattern
