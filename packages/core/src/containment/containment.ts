/**
 * Exact compiled-language containment checking.
 * @packageDocumentation
 */

import type {
  AnchoringComparison,
  CompiledLanguage,
  CompiledPathLanguage,
  CompiledPattern,
  CompiledStringPattern,
  ContainmentExplanation,
  ContainmentFailureReason,
  ContainmentProof,
  ContainmentResult,
  DepthComparison,
  MixedContainmentExplanation,
  PathContainmentExplanation,
  PatternRelationship,
  PrefixComparison,
  SegmentComparisonEntry,
  SegmentConstraint,
  StringContainmentExplanation,
  StructuralDifferences,
  SuffixComparison,
  WitnessPath,
} from '../types'
import {
  characterDifference,
  characterIntersection,
  characterIsEmpty,
  findCharacterWitness,
  testCharacterAutomaton,
} from '../language'

/**
 * Prove the containment relationship between two compiled languages.
 *
 * A is a subset of B exactly when `A \ B` is empty. The reverse difference
 * proves superset/equality, while intersection emptiness proves disjointness.
 * No result is inferred from a finite sample corpus.
 *
 * @param a - First compiled language.
 * @param b - Second compiled language.
 * @returns Exact relationship, counterexamples, and domain-aware explanation.
 * @public
 */
export function checkContainment(
  a: CompiledPathLanguage,
  b: CompiledPathLanguage,
): ContainmentResult<PathContainmentExplanation>
/**
 * Prove containment between two string-domain languages.
 * @param a - First string language.
 * @param b - Second string language.
 * @returns Exact result with a string-domain explanation.
 * @public
 */
export function checkContainment(
  a: CompiledStringPattern,
  b: CompiledStringPattern,
): ContainmentResult<StringContainmentExplanation>
/**
 * Prove containment from a path language to a string language.
 * @param a - First, path-domain language.
 * @param b - Second, string-domain language.
 * @returns Exact result with a mixed-domain explanation.
 * @public
 */
export function checkContainment(
  a: CompiledPathLanguage,
  b: CompiledStringPattern,
): ContainmentResult<MixedContainmentExplanation>
/**
 * Prove containment from a string language to a path language.
 * @param a - First, string-domain language.
 * @param b - Second, path-domain language.
 * @returns Exact result with a mixed-domain explanation.
 * @public
 */
export function checkContainment(
  a: CompiledStringPattern,
  b: CompiledPathLanguage,
): ContainmentResult<MixedContainmentExplanation>
/** Prove containment for any compiled-language pair using exact character-language operations. @public */
export function checkContainment(a: CompiledLanguage, b: CompiledLanguage): ContainmentResult
export function checkContainment(a: CompiledLanguage, b: CompiledLanguage): ContainmentResult {
  const aMinusB = characterDifference(a.language, b.language)
  const bMinusA = characterDifference(b.language, a.language)
  const intersection = characterIntersection(a.language, b.language)
  const counterexample = findCharacterWitness(aMinusB)
  const reverseCounterexample = findCharacterWitness(bMinusA)
  const sharedWitness = findCharacterWitness(intersection)
  const isSubset = characterIsEmpty(aMinusB)
  const isSuperset = characterIsEmpty(bMinusA)
  const hasOverlap = !characterIsEmpty(intersection)
  const isEqual = isSubset && isSuperset
  const relationship = classifyRelationship(isSubset, isSuperset, hasOverlap)
  const proof: ContainmentProof = {
    aMinusBEmpty: isSubset,
    bMinusAEmpty: isSuperset,
    intersectionEmpty: !hasOverlap,
  }
  const witnesses = buildValidatedWitnesses(a, b, counterexample, reverseCounterexample, sharedWitness)
  const explanation = buildExplanation(a, b, relationship, proof, witnesses, counterexample)

  return {
    patternA: a.source,
    patternB: b.source,
    isSubset,
    isSuperset,
    isEqual,
    hasOverlap,
    relationship,
    counterexample,
    reverseCounterexample,
    explanation,
  }
}

/** Classify exact emptiness facts into the public relationship vocabulary. */
function classifyRelationship(isSubset: boolean, isSuperset: boolean, hasOverlap: boolean): PatternRelationship {
  if (isSubset && isSuperset) return 'equal'
  if (isSubset) return 'subset'
  if (isSuperset) return 'superset'
  return hasOverlap ? 'overlapping' : 'disjoint'
}

/** Check whether a path language retains parsed source-glob metadata. */
function isSourcePathPattern(pattern: CompiledLanguage): pattern is CompiledPattern {
  return 'ast' in pattern && 'quickReject' in pattern
}

/**
 * Turn exact automaton witnesses into public records and verify their truth
 * table before exposing them. This guards against adapter/witness regressions.
 */
function buildValidatedWitnesses(
  a: CompiledLanguage,
  b: CompiledLanguage,
  counterexample: string | undefined,
  reverseCounterexample: string | undefined,
  sharedWitness: string | undefined,
): readonly WitnessPath[] {
  const witnesses: WitnessPath[] = []
  addWitness(witnesses, a, b, counterexample, true, false, 'counterexample')
  addWitness(witnesses, a, b, reverseCounterexample, false, true, 'reverse_counterexample')
  addWitness(witnesses, a, b, sharedWitness, true, true, 'shared')
  return witnesses
}

/** Validate and append one optional witness. */
function addWitness(
  witnesses: WitnessPath[],
  a: CompiledLanguage,
  b: CompiledLanguage,
  input: string | undefined,
  matchesA: boolean,
  matchesB: boolean,
  category: WitnessPath['category'],
): void {
  if (input === undefined) return

  const actualA = testCharacterAutomaton(a.language, input)
  const actualB = testCharacterAutomaton(b.language, input)
  if (actualA !== matchesA || actualB !== matchesB) {
    throw new Error(`Character-automaton witness failed validation for ${category}.`)
  }
  witnesses.push({ path: input, matchesA, matchesB, category })
}

/** Build a source-aware path explanation or a witness-only domain explanation. */
function buildExplanation(
  a: CompiledLanguage,
  b: CompiledLanguage,
  relationship: PatternRelationship,
  proof: ContainmentProof,
  witnesses: readonly WitnessPath[],
  counterexample: string | undefined,
): ContainmentExplanation {
  if (isSourcePathPattern(a) && isSourcePathPattern(b)) {
    return {
      domain: 'path',
      proof,
      witnesses,
      structuralAnalysis: 'available',
      failureReasons: determineFailureReasons(a, b, relationship, counterexample),
      segmentComparison: buildSegmentComparison(a, b),
      structuralDiffs: buildStructuralDifferences(a, b),
    }
  }

  if (a.domain !== b.domain) return { domain: 'mixed', proof, witnesses }
  if (a.domain === 'string') return { domain: 'string', proof, witnesses }

  // Computed path languages no longer have a faithful glob AST. Preserve the
  // path discriminant while explicitly marking structural diagnostics absent.
  return {
    domain: 'path',
    proof,
    witnesses,
    structuralAnalysis: 'unavailable',
    failureReasons: [],
    segmentComparison: [],
    structuralDiffs: unavailableStructuralDifferences(),
  }
}

/** Return neutral structural fields when no source AST exists to inspect. */
function unavailableStructuralDifferences(): StructuralDifferences {
  return {
    depthDifference: {
      differ: false,
      patternAMin: 0,
      patternAMax: 'unbounded',
      patternBMin: 0,
      patternBMax: 'unbounded',
    },
    prefixDifference: { differ: false },
    suffixDifference: { differ: false },
    anchoringDifference: { differ: false, patternAAbsolute: false, patternBAbsolute: false },
  }
}

/** Derive path-oriented diagnostic categories without affecting the proof. */
function determineFailureReasons(
  a: CompiledPattern,
  b: CompiledPattern,
  relationship: PatternRelationship,
  counterexample: string | undefined,
): readonly ContainmentFailureReason[] {
  if (relationship === 'subset' || relationship === 'equal') return []

  const reasons: ContainmentFailureReason[] = []
  if (
    a.isUnbounded !== b.isUnbounded ||
    a.minSegments < b.minSegments ||
    (!a.isUnbounded && !b.isUnbounded && (a.maxSegments ?? 0) > (b.maxSegments ?? 0))
  ) {
    reasons.push('depth_mismatch')
  }
  if (
    a.quickReject.requiredPrefix !== b.quickReject.requiredPrefix &&
    (!b.quickReject.requiredPrefix || !a.quickReject.requiredPrefix?.startsWith(b.quickReject.requiredPrefix))
  ) {
    reasons.push('prefix_mismatch')
  }
  if (
    a.quickReject.requiredSuffix !== b.quickReject.requiredSuffix &&
    (!b.quickReject.requiredSuffix || !a.quickReject.requiredSuffix?.endsWith(b.quickReject.requiredSuffix))
  ) {
    reasons.push('suffix_mismatch')
  }
  if (counterexample !== undefined && reasons.length === 0) reasons.push('segment_mismatch')
  return reasons
}

/** Build a short segment-by-segment source diagnostic. */
function buildSegmentComparison(a: CompiledPattern, b: CompiledPattern): readonly SegmentComparisonEntry[] {
  const maxPositions = Math.max(a.maxSegments ?? 10, b.maxSegments ?? 10, a.minSegments, b.minSegments)
  const entries: SegmentComparisonEntry[] = []
  for (let position = 0; position < Math.min(maxPositions, 5); position++) {
    const patternAAllows = getConstraintAtPosition(a, position)
    const patternBAllows = getConstraintAtPosition(b, position)
    const aSubsetOfB = isConstraintSubset(patternAAllows, patternBAllows)
    entries.push({
      position,
      patternAAllows,
      patternBAllows,
      aSubsetOfB,
      difference: aSubsetOfB ? undefined : describeConstraintDifference(patternAAllows, patternBAllows),
    })
  }
  return entries
}

/** Read one approximate structural constraint from a source glob AST. */
function getConstraintAtPosition(pattern: CompiledPattern, position: number): SegmentConstraint {
  if (pattern.ast.root.type !== 'sequence') return { type: 'any', optional: true, repeatable: false }
  const segment = pattern.ast.root.segments[position]
  if (!segment) {
    return pattern.isUnbounded
      ? { type: 'any_sequence', optional: true, repeatable: true }
      : { type: 'end', optional: false, repeatable: false }
  }

  switch (segment.type) {
    case 'literal':
      return { type: 'literal', literalValue: segment.value, optional: false, repeatable: false }
    case 'wildcard':
      return { type: 'wildcard', wildcardPattern: segment.pattern, optional: false, repeatable: false }
    case 'globstar':
      return { type: 'any_sequence', optional: true, repeatable: true }
    case 'charclass':
      return {
        type: 'charclass',
        charclassDescription: describeCharClass(segment),
        optional: false,
        repeatable: false,
      }
    case 'composite':
      return { type: 'wildcard', wildcardPattern: 'composite', optional: false, repeatable: false }
  }
}

/** Render a parsed glob character class for diagnostics. */
function describeCharClass(segment: import('../types').CharClassSegment): string {
  const ranges = segment.ranges.map((range) => `${range.start}-${range.end}`)
  const characters = segment.chars ? [`[${segment.chars}]`] : []
  return `${segment.negated ? 'not ' : ''}${[...characters, ...ranges].join(', ')}`
}

/** Compare source constraints for diagnostics only; proofs use automata. */
function isConstraintSubset(a: SegmentConstraint, b: SegmentConstraint): boolean {
  if (b.type === 'any_sequence' || b.type === 'any') return true
  if (a.type === 'any_sequence') return false
  if (b.type === 'end') return a.type === 'end'
  if (a.type === 'end') return false
  if (a.type === 'literal') {
    if (b.type === 'literal') return a.literalValue === b.literalValue
    return b.type === 'wildcard'
  }
  return a.type === 'wildcard' && b.type === 'wildcard'
}

/** Explain one approximate structural mismatch. */
function describeConstraintDifference(a: SegmentConstraint, b: SegmentConstraint): string {
  if (a.type === 'any_sequence' && b.type !== 'any_sequence') return 'A allows unlimited depth, B is bounded'
  if (a.type === 'literal' && b.type === 'literal' && a.literalValue !== b.literalValue) {
    return `A requires "${a.literalValue}", B requires "${b.literalValue}"`
  }
  if (a.type === 'wildcard' && b.type === 'literal') {
    return `A allows a wildcard segment, B requires exact "${b.literalValue}"`
  }
  return 'Constraint mismatch'
}

/** Build source-level structural differences for path diagnostics. */
function buildStructuralDifferences(a: CompiledPattern, b: CompiledPattern): StructuralDifferences {
  return {
    depthDifference: buildDepthComparison(a, b),
    prefixDifference: buildPrefixComparison(a, b),
    suffixDifference: buildSuffixComparison(a, b),
    anchoringDifference: buildAnchoringComparison(a, b),
  }
}

/** Compare path-depth metadata. */
function buildDepthComparison(a: CompiledPattern, b: CompiledPattern): DepthComparison {
  const patternAMax = a.maxSegments ?? 'unbounded'
  const patternBMax = b.maxSegments ?? 'unbounded'
  const differ = a.minSegments !== b.minSegments || patternAMax !== patternBMax
  let explanation: string | undefined
  if (a.isUnbounded && !b.isUnbounded) explanation = `A is unbounded, B is limited to ${patternBMax} segments`
  else if (!a.isUnbounded && b.isUnbounded) explanation = `A is limited to ${patternAMax} segments, B is unbounded`
  else if (a.minSegments !== b.minSegments) {
    explanation = `A requires at least ${a.minSegments} segments, B requires ${b.minSegments}`
  }
  return { differ, patternAMin: a.minSegments, patternAMax, patternBMin: b.minSegments, patternBMax, explanation }
}

/** Compare required path-prefix metadata. */
function buildPrefixComparison(a: CompiledPattern, b: CompiledPattern): PrefixComparison {
  const patternAPrefix = a.quickReject.requiredPrefix
  const patternBPrefix = b.quickReject.requiredPrefix
  const differ = patternAPrefix !== patternBPrefix
  const explanation = differ ? `A requires "${patternAPrefix ?? ''}", B requires "${patternBPrefix ?? ''}"` : undefined
  return { differ, patternAPrefix, patternBPrefix, explanation }
}

/** Compare required path-suffix metadata. */
function buildSuffixComparison(a: CompiledPattern, b: CompiledPattern): SuffixComparison {
  const patternASuffix = a.quickReject.requiredSuffix
  const patternBSuffix = b.quickReject.requiredSuffix
  const differ = patternASuffix !== patternBSuffix
  const explanation = differ ? `A requires "${patternASuffix ?? ''}", B requires "${patternBSuffix ?? ''}"` : undefined
  return { differ, patternASuffix, patternBSuffix, explanation }
}

/** Compare absolute/relative source metadata. */
function buildAnchoringComparison(a: CompiledPattern, b: CompiledPattern): AnchoringComparison {
  const patternAAbsolute = a.ast.isAbsolute
  const patternBAbsolute = b.ast.isAbsolute
  const differ = patternAAbsolute !== patternBAbsolute
  const explanation = differ
    ? patternAAbsolute
      ? 'A is absolute, B is relative'
      : 'A is relative, B is absolute'
    : undefined
  return { differ, patternAAbsolute, patternBAbsolute, explanation }
}
