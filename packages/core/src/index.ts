/**
 * Exact Glob and Regex Language Algebra
 *
 * Parse, compile, match, and compare glob paths and supported JavaScript
 * regular expressions with exact finite-automaton set operations.
 *
 * @packageDocumentation
 */

/**
 * Library version.
 * @public
 */
export const version = '0.0.0'

// =============================================================================
// Types
// =============================================================================

export type {
  // AST types
  PathPattern,
  PatternNode,
  SegmentSequence,
  Alternation,
  Segment,
  LiteralSegment,
  WildcardSegment,
  WildcardPart,
  GlobstarSegment,
  CharClassSegment,
  CharRange,
  CompositeSegment,
  SegmentPart,
  // Automaton types
  CompiledPattern,
  QuickRejectFilter,
  SegmentAutomaton,
  AutomatonState,
  AutomatonTransition,
  LiteralTransition,
  WildcardTransition,
  GlobstarTransition,
  EpsilonTransition,
  CharacterAutomaton,
  CompiledComputedPattern,
  CompiledLanguage,
  CompiledPathLanguage,
  CompiledRegexPattern,
  CompiledStringPattern,
  PatternDomain,
  PatternOperation,
  RegexCompileOptions,
  RegexDirectCompileOptions,
  RegexMatchMode,
  RegexParseOptions,
  RegexPattern,
  // Containment types
  PatternRelationship,
  ContainmentFailureReason,
  WitnessPath,
  WitnessCategory,
  ContainmentExplanation,
  ContainmentExplanationBase,
  ContainmentProof,
  MixedContainmentExplanation,
  PathContainmentExplanation,
  StringContainmentExplanation,
  SegmentComparisonEntry,
  SegmentConstraint,
  SegmentConstraintType,
  StructuralDifferences,
  DepthComparison,
  PrefixComparison,
  SuffixComparison,
  AnchoringComparison,
  ContainmentResult,
  PatternDescription,
  PatternAnalysis,
  // Error types
  PatternErrorCode,
  PatternError,
} from './types'
export { AutomatonLimitError, RegexPatternError } from './types'

// =============================================================================
// Parsing
// =============================================================================

export { parsePattern } from './parse'
export { validatePattern, isValidPattern } from './parse'
export { expandBraces, countBraceExpansions } from './parse'

// =============================================================================
// Compilation
// =============================================================================

export { compilePattern } from './compile'
export { buildAutomaton, getMinSegments, getMaxSegments, isUnbounded } from './compile'
export { buildQuickRejectFilter, applyQuickReject } from './compile'

// =============================================================================
// Regular Expressions
// =============================================================================

export { compileRegex, matchString, parseRegex, type RegexInput } from './regex'

// =============================================================================
// Matching
// =============================================================================

export { matchPath, matchPathWithContext, matchPathDirect } from './match'
export { matchSegment, segmentToRegex } from './match'
export {
  normalizePath,
  pathToSegments,
  segmentsToPath,
  isAbsolutePath,
  getExtension,
  getBasename,
  getDirname,
  isAncestorPath,
  commonPrefix,
  type PathContext,
} from './match'

// =============================================================================
// Automaton Operations
// =============================================================================

export { determinize, DEFAULT_MAX_DFA_STATES, type DeterminizeOptions } from './automaton'
export { complement } from './automaton'
export { intersect, union } from './automaton'
export { isEmpty, findWitness, countPaths } from './automaton'

// =============================================================================
// Pattern Algebra (Set Operations)
// =============================================================================

export { patternIntersect, patternUnion, patternComplement, patternDifference } from './automaton'

// =============================================================================
// Containment Checking
// =============================================================================

export { checkContainment } from './containment'
export { analyzePatterns, areEquivalent, hasOverlap, areDisjoint, summarizeRelationship } from './containment'
