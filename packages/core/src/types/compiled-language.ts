import type { CompiledPattern } from './automaton'
import type { CharacterAutomaton } from './language'

/** The input universe in which a compiled language is interpreted. @public */
export type PatternDomain = 'path'

/** Set operation that produced a computed language. @public */
export type PatternOperation = 'intersection' | 'union' | 'complement' | 'difference'

/**
 * A path language produced by applying set operations to compiled globs.
 *
 * Computed values keep their direct operands for diagnostics without
 * fabricating a glob AST or legacy segment automaton. Their character
 * automaton is the only matching and proof authority.
 *
 * @public
 */
export interface CompiledComputedPattern {
  /** Human-readable synthetic expression describing the operation. */
  readonly source: string

  /** Computed globs consume canonical paths. */
  readonly domain: 'path'

  /** Identifies a value produced by set algebra rather than source parsing. */
  readonly syntax: 'computed'

  /** Operation that produced this language. */
  readonly operation: PatternOperation

  /** Direct operands used to produce this language. */
  readonly operands: readonly CompiledPathLanguage[]

  /** Exact character-level language used by matching and further algebra. */
  readonly language: CharacterAutomaton
}

/** Any path-domain compiled language accepted by {@link matchPath}. @public */
export type CompiledPathLanguage = CompiledPattern | CompiledComputedPattern
