/**
 * Exact path-language analysis utilities.
 * @packageDocumentation
 */

import type {
  CompiledPathLanguage,
  PathContainmentExplanation,
  PatternAnalysis,
  PatternDescription,
  PatternRelationship,
} from '../types'
import { characterDifference, characterIntersection, characterIsEmpty, findCharacterWitness } from '../language'
import { checkContainment } from './containment'

/**
 * Analyze the relationship between two compiled path languages.
 *
 * Every emptiness result and example is derived from the same exact automata
 * used by matching and containment. This prevents human-readable analysis
 * from disagreeing with the top-level relationship classification.
 *
 * @param a - First compiled path language.
 * @param b - Second compiled path language.
 * @returns Exact relationship, intersection, and directional differences.
 * @public
 */
export function analyzePatterns(
  a: CompiledPathLanguage,
  b: CompiledPathLanguage,
): PatternAnalysis<PathContainmentExplanation> {
  const containment = checkContainment(a, b)
  const intersectionLanguage = characterIntersection(a.language, b.language)
  const aMinusBLanguage = characterDifference(a.language, b.language)
  const bMinusALanguage = characterDifference(b.language, a.language)

  return {
    patternA: a.source,
    patternB: b.source,
    relationship: containment.relationship,
    containment,
    intersection: describeLanguage(
      intersectionLanguage,
      containment.isSubset ? a.source : containment.isSuperset ? b.source : undefined,
      `Paths accepted by both "${a.source}" and "${b.source}"`,
      'The compiled path languages have no paths in common',
    ),
    aMinusB: describeLanguage(
      aMinusBLanguage,
      undefined,
      `Paths accepted by "${a.source}" but not "${b.source}"`,
      `Every path accepted by "${a.source}" is also accepted by "${b.source}"`,
    ),
    bMinusA: describeLanguage(
      bMinusALanguage,
      undefined,
      `Paths accepted by "${b.source}" but not "${a.source}"`,
      `Every path accepted by "${b.source}" is also accepted by "${a.source}"`,
    ),
  }
}

/** Build a description whose emptiness and example come from one automaton. */
function describeLanguage(
  language: CompiledPathLanguage['language'],
  pattern: string | undefined,
  nonEmptyDescription: string,
  emptyDescription: string,
): PatternDescription {
  if (characterIsEmpty(language)) {
    return { isEmpty: true, description: emptyDescription }
  }

  const witness = findCharacterWitness(language)
  // `characterIsEmpty` and witness generation share the same DFA. Reaching
  // this branch without a witness would therefore indicate an adapter defect.
  if (witness === undefined) {
    throw new Error('A non-empty character language did not produce a witness.')
  }

  return {
    isEmpty: false,
    examples: [witness],
    pattern,
    description: nonEmptyDescription,
  }
}

/** Determine whether two compiled path languages accept exactly the same paths. @public */
export function areEquivalent(a: CompiledPathLanguage, b: CompiledPathLanguage): boolean {
  return checkContainment(a, b).isEqual
}

/** Determine whether two compiled path languages accept at least one common path. @public */
export function hasOverlap(a: CompiledPathLanguage, b: CompiledPathLanguage): boolean {
  return !characterIsEmpty(characterIntersection(a.language, b.language))
}

/** Determine whether two compiled path languages accept no common paths. @public */
export function areDisjoint(a: CompiledPathLanguage, b: CompiledPathLanguage): boolean {
  return !hasOverlap(a, b)
}

/**
 * Get a human-readable summary of a path-language relationship.
 *
 * @param relationship - Exact relationship classification.
 * @param patternA - Source label of the first language.
 * @param patternB - Source label of the second language.
 * @returns Human-readable description.
 * @public
 */
export function summarizeRelationship(relationship: PatternRelationship, patternA: string, patternB: string): string {
  switch (relationship) {
    case 'equal':
      return `"${patternA}" and "${patternB}" accept exactly the same paths`
    case 'subset':
      return `"${patternA}" is contained within "${patternB}"`
    case 'superset':
      return `"${patternA}" contains "${patternB}"`
    case 'overlapping':
      return `"${patternA}" and "${patternB}" accept some common paths, but neither contains the other`
    case 'disjoint':
      return `"${patternA}" and "${patternB}" accept no common paths`
  }
}
