/**
 * Exact compiled-language analysis utilities.
 * @packageDocumentation
 */

import type {
  CompiledLanguage,
  CompiledPathLanguage,
  CompiledStringPattern,
  MixedContainmentExplanation,
  PathContainmentExplanation,
  PatternAnalysis,
  PatternDescription,
  PatternRelationship,
  StringContainmentExplanation,
} from '../types'
import { characterDifference, characterIntersection, characterIsEmpty, findCharacterWitness } from '../language'
import { checkContainment } from './containment'

/**
 * Analyze the relationship between two compiled languages.
 *
 * Every emptiness result and example is derived from the same exact automata
 * used by matching and containment. This prevents human-readable analysis
 * from disagreeing with the top-level relationship classification.
 *
 * @param a - First compiled language.
 * @param b - Second compiled language.
 * @returns Exact relationship, intersection, and directional differences.
 * @public
 */
export function analyzePatterns(
  a: CompiledPathLanguage,
  b: CompiledPathLanguage,
): PatternAnalysis<PathContainmentExplanation>
/**
 * Analyze two string-domain languages and retain the string explanation discriminator.
 * @param a - First string language.
 * @param b - Second string language.
 * @returns Exact string-domain analysis.
 * @public
 */
export function analyzePatterns(
  a: CompiledStringPattern,
  b: CompiledStringPattern,
): PatternAnalysis<StringContainmentExplanation>
/**
 * Analyze a path and string language pair and retain the mixed explanation discriminator.
 * @param a - First, path-domain language.
 * @param b - Second, string-domain language.
 * @returns Exact mixed-domain analysis.
 * @public
 */
export function analyzePatterns(
  a: CompiledPathLanguage,
  b: CompiledStringPattern,
): PatternAnalysis<MixedContainmentExplanation>
/**
 * Analyze a string and path language pair and retain the mixed explanation discriminator.
 * @param a - First, string-domain language.
 * @param b - Second, path-domain language.
 * @returns Exact mixed-domain analysis.
 * @public
 */
export function analyzePatterns(
  a: CompiledStringPattern,
  b: CompiledPathLanguage,
): PatternAnalysis<MixedContainmentExplanation>
/**
 * Analyze any compiled language pair using the common exact character-language representation.
 * @param a - First compiled language.
 * @param b - Second compiled language.
 * @returns Exact domain-aware analysis.
 * @public
 */
export function analyzePatterns(a: CompiledLanguage, b: CompiledLanguage): PatternAnalysis
export function analyzePatterns(a: CompiledLanguage, b: CompiledLanguage): PatternAnalysis {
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
      `Inputs accepted by both "${a.source}" and "${b.source}"`,
      'The compiled languages have no inputs in common',
    ),
    aMinusB: describeLanguage(
      aMinusBLanguage,
      undefined,
      `Inputs accepted by "${a.source}" but not "${b.source}"`,
      `Every input accepted by "${a.source}" is also accepted by "${b.source}"`,
    ),
    bMinusA: describeLanguage(
      bMinusALanguage,
      undefined,
      `Inputs accepted by "${b.source}" but not "${a.source}"`,
      `Every input accepted by "${b.source}" is also accepted by "${a.source}"`,
    ),
  }
}

/** Build a description whose emptiness and example come from one automaton. */
function describeLanguage(
  language: CompiledLanguage['language'],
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

/** Determine whether two compiled languages accept exactly the same inputs. @public */
export function areEquivalent(a: CompiledLanguage, b: CompiledLanguage): boolean {
  return checkContainment(a, b).isEqual
}

/** Determine whether two compiled languages accept at least one common input. @public */
export function hasOverlap(a: CompiledLanguage, b: CompiledLanguage): boolean {
  return !characterIsEmpty(characterIntersection(a.language, b.language))
}

/** Determine whether two compiled languages accept no common inputs. @public */
export function areDisjoint(a: CompiledLanguage, b: CompiledLanguage): boolean {
  return !hasOverlap(a, b)
}

/**
 * Get a human-readable summary of a compiled-language relationship.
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
      return `"${patternA}" and "${patternB}" accept exactly the same inputs`
    case 'subset':
      return `"${patternA}" is contained within "${patternB}"`
    case 'superset':
      return `"${patternA}" contains "${patternB}"`
    case 'overlapping':
      return `"${patternA}" and "${patternB}" accept some common inputs, but neither contains the other`
    case 'disjoint':
      return `"${patternA}" and "${patternB}" accept no common inputs`
  }
}
