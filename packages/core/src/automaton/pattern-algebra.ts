/**
 * Pattern-level set operations (pattern algebra).
 *
 * Glob and regex inputs both lower to the same character-language
 * representation. Set operations therefore return computed values whose
 * character automaton is the only matching and proof authority.
 *
 * @packageDocumentation
 */

import type {
  CharacterAutomaton,
  CompiledComputedPattern,
  CompiledLanguage,
  CompiledPathLanguage,
  CompiledPattern,
  CompiledStringPattern,
  PatternDomain,
} from '../types'
import { createPathUniverseLanguage } from '../compile/glob-language'
import { characterComplement, characterDifference, characterIntersection, characterUnion } from '../language'

// =============================================================================
// PATTERN SET OPERATIONS
// =============================================================================

/**
 * Compute the intersection of two patterns.
 *
 * The result matches paths that match BOTH input patterns.
 * L(result) = L(a) ∩ L(b)
 *
 * @param a - First pattern
 * @param b - Second pattern
 * @returns Pattern matching paths in both a and b
 *
 * @public
 */
export function patternIntersect(a: CompiledPattern, b: CompiledPattern): CompiledComputedPattern<'path'>
/**
 * Intersect a path language with any compiled language.
 * @param a - Path-domain left operand.
 * @param b - Right operand in either domain.
 * @returns A path-domain computed value.
 * @public
 */
export function patternIntersect(a: CompiledPathLanguage, b: CompiledLanguage): CompiledComputedPattern<'path'>
/**
 * Intersect any compiled language with a path language.
 * @param a - Left operand in either domain.
 * @param b - Path-domain right operand.
 * @returns A path-domain computed value.
 * @public
 */
export function patternIntersect(a: CompiledLanguage, b: CompiledPathLanguage): CompiledComputedPattern<'path'>
/**
 * Intersect two string languages.
 * @param a - String-domain left operand.
 * @param b - String-domain right operand.
 * @returns A string-domain computed value.
 * @public
 */
export function patternIntersect(a: CompiledStringPattern, b: CompiledStringPattern): CompiledComputedPattern<'string'>
/**
 * Intersect any two compiled languages through their normalized character automata.
 * @param a - Left compiled language.
 * @param b - Right compiled language.
 * @returns A computed value in the intersection domain.
 * @public
 */
export function patternIntersect(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern
export function patternIntersect(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern {
  const source = `(${a.source}) ∩ (${b.source})`
  const language = characterIntersection(a.language, b.language)
  return createComputedPattern(source, domainForIntersection(a, b), 'intersection', [a, b], language)
}

/**
 * Compute the union of two patterns.
 *
 * The result matches paths that match EITHER input pattern.
 * L(result) = L(a) ∪ L(b)
 *
 * @param a - First pattern
 * @param b - Second pattern
 * @returns Pattern matching paths in a or b (or both)
 *
 * @public
 */
export function patternUnion(a: CompiledPattern, b: CompiledPattern): CompiledComputedPattern<'path'>
/**
 * Unite a string language with any compiled language.
 * @param a - String-domain left operand.
 * @param b - Right operand in either domain.
 * @returns A string-domain computed value.
 * @public
 */
export function patternUnion(a: CompiledStringPattern, b: CompiledLanguage): CompiledComputedPattern<'string'>
/**
 * Unite any compiled language with a string language.
 * @param a - Left operand in either domain.
 * @param b - String-domain right operand.
 * @returns A string-domain computed value.
 * @public
 */
export function patternUnion(a: CompiledLanguage, b: CompiledStringPattern): CompiledComputedPattern<'string'>
/**
 * Unite two path languages.
 * @param a - Path-domain left operand.
 * @param b - Path-domain right operand.
 * @returns A path-domain computed value.
 * @public
 */
export function patternUnion(a: CompiledPathLanguage, b: CompiledPathLanguage): CompiledComputedPattern<'path'>
/**
 * Unite any two compiled languages through their normalized character automata.
 * @param a - Left compiled language.
 * @param b - Right compiled language.
 * @returns A computed value in the union domain.
 * @public
 */
export function patternUnion(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern
export function patternUnion(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern {
  const source = `(${a.source}) ∪ (${b.source})`
  const language = characterUnion(a.language, b.language)
  return createComputedPattern(source, domainForUnion(a, b), 'union', [a, b], language)
}

/**
 * Compute the complement of a pattern.
 *
 * The result matches paths that do NOT match the input pattern.
 * L(result) = Σ* - L(a)
 *
 * @param a - Pattern to complement
 * @returns Pattern matching paths not matched by a
 *
 * @public
 */
export function patternComplement(a: CompiledPattern): CompiledComputedPattern<'path'>
/**
 * Complement a path language within the canonical path universe.
 * @param a - Path-domain operand.
 * @returns A path-domain computed value.
 * @public
 */
export function patternComplement(a: CompiledPathLanguage): CompiledComputedPattern<'path'>
/**
 * Complement a string language within the complete string universe.
 * @param a - String-domain operand.
 * @returns A string-domain computed value.
 * @public
 */
export function patternComplement(a: CompiledStringPattern): CompiledComputedPattern<'string'>
/**
 * Complement a compiled language while preserving its domain.
 * @param a - Compiled-language operand.
 * @returns A computed value in the operand's domain.
 * @public
 */
export function patternComplement(a: CompiledLanguage): CompiledComputedPattern
export function patternComplement(a: CompiledLanguage): CompiledComputedPattern {
  const source = `¬(${a.source})`
  const rawComplement = characterComplement(a.language)
  const language =
    a.domain === 'path' ? characterIntersection(rawComplement, createPathUniverseLanguage()) : rawComplement
  return createComputedPattern(source, a.domain, 'complement', [a], language)
}

/**
 * Compute the difference of two patterns.
 *
 * The result matches paths that match a but NOT b.
 * L(result) = L(a) - L(b) = L(a) ∩ L(¬b)
 *
 * @param a - Pattern to subtract from
 * @param b - Pattern to subtract
 * @returns Pattern matching paths in a but not in b
 *
 * @public
 */
export function patternDifference(a: CompiledPattern, b: CompiledPattern): CompiledComputedPattern<'path'>
/**
 * Subtract any compiled language from a path language.
 * @param a - Path-domain left operand.
 * @param b - Right operand to subtract.
 * @returns A path-domain computed value.
 * @public
 */
export function patternDifference(a: CompiledPathLanguage, b: CompiledLanguage): CompiledComputedPattern<'path'>
/**
 * Subtract any compiled language from a string language.
 * @param a - String-domain left operand.
 * @param b - Right operand to subtract.
 * @returns A string-domain computed value.
 * @public
 */
export function patternDifference(a: CompiledStringPattern, b: CompiledLanguage): CompiledComputedPattern<'string'>
/**
 * Subtract the right language from the left while preserving the left operand's domain.
 * @param a - Left compiled language.
 * @param b - Right compiled language to subtract.
 * @returns A computed value in the left operand's domain.
 * @public
 */
export function patternDifference(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern
export function patternDifference(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern {
  const source = `(${a.source}) \\ (${b.source})`
  const language = characterDifference(a.language, b.language)
  return createComputedPattern(source, a.domain, 'difference', [a, b], language)
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

type SyntheticOperation = 'intersection' | 'union' | 'complement' | 'difference'

/** Intersection is path-scoped whenever either operand is path-scoped. */
function domainForIntersection(a: CompiledLanguage, b: CompiledLanguage): PatternDomain {
  return a.domain === 'path' || b.domain === 'path' ? 'path' : 'string'
}

/** Union is string-scoped whenever either operand can accept arbitrary strings. */
function domainForUnion(a: CompiledLanguage, b: CompiledLanguage): PatternDomain {
  return a.domain === 'string' || b.domain === 'string' ? 'string' : 'path'
}

/** Create a computed language without inventing source-syntax metadata. */
function createComputedPattern<TDomain extends PatternDomain>(
  source: string,
  domain: TDomain,
  operation: SyntheticOperation,
  operands: readonly CompiledLanguage[],
  language: CharacterAutomaton,
): CompiledComputedPattern<TDomain> {
  return { source, domain, syntax: 'computed', operation, operands, language }
}
