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

// Exact path-language result types
export type {
  CompiledComputedPattern,
  CompiledPathLanguage,
  PatternDomain,
  PatternOperation,
} from './compiled-language'

// Containment types
export type {
  PatternRelationship,
  ContainmentFailureReason,
  WitnessPath,
  WitnessCategory,
  ContainmentProof,
  ContainmentExplanationBase,
  ContainmentExplanation,
  PathContainmentExplanation,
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
