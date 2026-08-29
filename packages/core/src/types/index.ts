/**
 * Type definitions for the path pattern language.
 * @packageDocumentation
 */

// AST types
export type {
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
} from './ast'

// Automaton types
export type {
  CompiledPattern,
  QuickRejectFilter,
  SegmentAutomaton,
  AutomatonState,
  AutomatonTransition,
  LiteralTransition,
  WildcardTransition,
  SegmentMatcher,
  GlobstarTransition,
  EpsilonTransition,
} from './automaton'

// Exact character-language types
export type {
  CharacterAllOptions,
  CharacterAutomaton,
  CharacterOperationOptions,
  CharacterRegexCompileOptions,
  CharacterRegexLiteral,
  CharacterRegexSource,
} from './language'

// Compiled-language domain types
export type {
  CompiledComputedPattern,
  CompiledLanguage,
  CompiledPathLanguage,
  CompiledStringPattern,
  PatternDomain,
  PatternOperation,
} from './compiled-language'

// Regular-expression types
export type {
  CompiledRegexPattern,
  RegexCompileOptions,
  RegexDirectCompileOptions,
  RegexMatchMode,
  RegexParseOptions,
  RegexPattern,
} from './regex'
export { RegexPatternError } from './regex'

// Containment types
export type {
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
} from './containment'

// Error types
export type { PatternErrorCode, PatternError } from './errors'
export { AutomatonLimitError } from './errors'
