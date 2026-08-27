/**
 * Exact set operations over compiled glob path languages.
 *
 * Both source globs and computed results use the same character-level
 * automaton, so every operation remains exact across repeated composition.
 *
 * @packageDocumentation
 */

import type { CharacterAutomaton, CompiledComputedPattern, CompiledPathLanguage, PatternOperation } from '../types'
import { createPathUniverseLanguage } from '../compile/glob-language'
import { characterDifference, characterIntersection, characterUnion } from '../language'

/** Compute the exact intersection of two canonical path languages. @public */
export function patternIntersect(a: CompiledPathLanguage, b: CompiledPathLanguage): CompiledComputedPattern {
  return createComputedPattern(
    `(${a.source}) ∩ (${b.source})`,
    'intersection',
    [a, b],
    characterIntersection(a.language, b.language),
  )
}

/** Compute the exact union of two canonical path languages. @public */
export function patternUnion(a: CompiledPathLanguage, b: CompiledPathLanguage): CompiledComputedPattern {
  return createComputedPattern(`(${a.source}) ∪ (${b.source})`, 'union', [a, b], characterUnion(a.language, b.language))
}

/** Complement a path language within the canonical path universe. @public */
export function patternComplement(a: CompiledPathLanguage): CompiledComputedPattern {
  return createComputedPattern(
    `¬(${a.source})`,
    'complement',
    [a],
    characterDifference(createPathUniverseLanguage(), a.language),
  )
}

/** Subtract the right path language from the left path language. @public */
export function patternDifference(a: CompiledPathLanguage, b: CompiledPathLanguage): CompiledComputedPattern {
  return createComputedPattern(
    `(${a.source}) \\ (${b.source})`,
    'difference',
    [a, b],
    characterDifference(a.language, b.language),
  )
}

/** Create a computed path value without inventing source-glob metadata. */
function createComputedPattern(
  source: string,
  operation: PatternOperation,
  operands: readonly CompiledPathLanguage[],
  language: CharacterAutomaton,
): CompiledComputedPattern {
  return { source, domain: 'path', syntax: 'computed', operation, operands, language }
}
