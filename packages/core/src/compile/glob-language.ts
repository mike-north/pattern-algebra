/**
 * Character-language compilation for parsed glob patterns.
 *
 * High-level matching and algebra operate on this representation so wildcard
 * character sets can be partitioned exactly. The legacy segment automaton is
 * still built for compatibility, but it is no longer the semantic authority.
 *
 * @packageDocumentation
 */

import type {
  CharClassSegment,
  CharacterAutomaton,
  CompositeSegment,
  PathPattern,
  PatternNode,
  Segment,
  SegmentPart,
  SegmentSequence,
  WildcardPart,
  WildcardSegment,
} from '../types'
import { characterDifference, compileCharacterAutomaton } from '../language'

/**
 * The universe accepted by path-domain complements.
 *
 * Paths are represented canonically with a leading slash. A path segment is
 * non-empty because callers are expected to provide normalized paths.
 */
const PATH_UNIVERSE_SOURCE = String.raw`\/(?:[^/]+(?:\/[^/]+)*)?`

/**
 * Compile a parsed glob into the exact character language used by matching
 * and set operations.
 *
 * @param pattern - Parsed glob pattern.
 * @returns The language of canonical, leading-slash paths matched by `pattern`.
 *
 * @internal
 */
export function compileGlobLanguage(pattern: PathPattern): CharacterAutomaton {
  const positiveLanguage = compileCharacterAutomaton(nodeToRegexSource(pattern.root))

  if (!pattern.isNegation) {
    return positiveLanguage
  }

  // Glob negation is relative to normalized paths, not every JavaScript
  // string. Restricting the complement here also fixes complement-of-negation
  // behavior in later algebra operations.
  const pathUniverse = compileCharacterAutomaton(PATH_UNIVERSE_SOURCE)
  return characterDifference(pathUniverse, positiveLanguage)
}

/**
 * Create the automaton defining the universe of the path domain.
 *
 * @returns An automaton accepting canonical leading-slash paths.
 *
 * @internal
 */
export function createPathUniverseLanguage(): CharacterAutomaton {
  return compileCharacterAutomaton(PATH_UNIVERSE_SOURCE)
}

/** Convert a glob AST node into an assertion-free JavaScript regex source. */
function nodeToRegexSource(node: PatternNode): string {
  if (node.type === 'sequence') {
    return sequenceToRegexSource(node)
  }

  return `(?:${node.branches.map(nodeToRegexSource).join('|')})`
}

/**
 * Compile a sequence while giving globstar ownership of its adjacent slash.
 * This is what makes a globstar between `src` and `index.ts` match both the
 * direct path and deeper paths without introducing empty path segments.
 */
function sequenceToRegexSource(sequence: SegmentSequence): string {
  const segments = collapseConsecutiveGlobstars(sequence.segments)

  if (segments.length === 0) {
    return String.raw`\/`
  }

  let source = String.raw`\/`

  for (let index = 0; index < segments.length; index++) {
    const segment = segments[index]

    if (segment.type === 'globstar') {
      if (segments.length === 1) {
        source += String.raw`(?:[^/]+(?:\/[^/]+)*)?`
      } else if (index === 0) {
        source += String.raw`(?:[^/]+\/)*`
      } else if (index === segments.length - 1) {
        source += String.raw`(?:\/[^/]+)*`
      } else {
        source += String.raw`(?:\/[^/]+)*\/`
      }
      continue
    }

    if (index > 0 && segments[index - 1].type !== 'globstar') {
      source += String.raw`\/`
    }
    source += segmentToRegexSource(segment)
  }

  return source
}

/** Consecutive globstars denote the same language as a single globstar. */
function collapseConsecutiveGlobstars(segments: readonly Segment[]): readonly Segment[] {
  const collapsed: Segment[] = []

  for (const segment of segments) {
    if (segment.type === 'globstar' && collapsed[collapsed.length - 1]?.type === 'globstar') {
      continue
    }
    collapsed.push(segment)
  }

  return collapsed
}

/** Convert a non-globstar segment to regex source that cannot cross `/`. */
function segmentToRegexSource(segment: Exclude<Segment, { readonly type: 'globstar' }>): string {
  switch (segment.type) {
    case 'literal':
      return escapeRegex(segment.value)
    case 'wildcard':
      return wildcardToRegexSource(segment)
    case 'charclass':
      return charClassToRegexSource(segment)
    case 'composite':
      return compositeToRegexSource(segment)
  }
}

/** Convert the parts of a wildcard segment to regex source. */
function wildcardToRegexSource(segment: WildcardSegment): string {
  // A wildcard segment still denotes one non-empty path segment. The
  // standalone `*` form must therefore not accept the empty string (the
  // separate `**` globstar is the construct that can consume zero segments).
  if (segment.parts.every((part) => part.type === 'star')) {
    return String.raw`[^/]+`
  }
  return segment.parts.map(wildcardPartToRegexSource).join('')
}

/** Convert one wildcard part while keeping it inside a path segment. */
function wildcardPartToRegexSource(part: WildcardPart): string {
  switch (part.type) {
    case 'literal':
      return escapeRegex(part.value)
    case 'star':
      return '[^/]*'
    case 'question':
      return '[^/]'
  }
}

/** Convert a composite segment's ordered parts to regex source. */
function compositeToRegexSource(segment: CompositeSegment): string {
  return segment.parts.map(segmentPartToRegexSource).join('')
}

/** Convert a composite segment part to regex source. */
function segmentPartToRegexSource(part: SegmentPart): string {
  switch (part.type) {
    case 'literal':
      return escapeRegex(part.value)
    case 'star':
      return '[^/]*'
    case 'question':
      return '[^/]'
    case 'charclass':
      return charClassToRegexSource(part.spec)
  }
}

/**
 * Convert a glob character class to a JavaScript character class.
 *
 * Every character is rendered as a UTF-16 escape. This avoids subtle escaping
 * bugs for `]`, `-`, and `^`, and lets positive ranges be split around `/` so
 * even a range such as `[.-0]` cannot cross a path boundary.
 */
function charClassToRegexSource(spec: CharClassSegment): string {
  if (spec.negated) {
    const excluded = [unicodeEscape('/'), ...spec.chars.split('').map(unicodeEscape)]
    for (const range of spec.ranges) {
      excluded.push(`${unicodeEscape(range.start)}-${unicodeEscape(range.end)}`)
    }
    return `[^${excluded.join('')}]`
  }

  const included: string[] = spec.chars
    .split('')
    .filter((character) => character !== '/')
    .map(unicodeEscape)

  for (const range of spec.ranges) {
    included.push(...renderRangeWithoutSlash(range.start, range.end))
  }

  // JavaScript and refa both treat `[]` as a valid, never-matching atom. It
  // therefore preserves the empty language when `/` was the class's only
  // member, without turning a previously parseable glob into an exception.
  return included.length === 0 ? '[]' : `[${included.join('')}]`
}

/** Render a positive range, splitting it when the range contains `/`. */
function renderRangeWithoutSlash(start: string, end: string): readonly string[] {
  const startCode = start.charCodeAt(0)
  const endCode = end.charCodeAt(0)
  const slashCode = '/'.charCodeAt(0)

  if (slashCode < startCode || slashCode > endCode) {
    return [`${unicodeEscape(start)}-${unicodeEscape(end)}`]
  }

  const ranges: string[] = []
  if (startCode < slashCode) {
    ranges.push(`${unicodeEscape(start)}-${unicodeEscape(String.fromCharCode(slashCode - 1))}`)
  }
  if (slashCode < endCode) {
    ranges.push(`${unicodeEscape(String.fromCharCode(slashCode + 1))}-${unicodeEscape(end)}`)
  }
  return ranges
}

/** Escape literal text for inclusion in generated regular-expression source. */
function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Render one UTF-16 code unit as an unambiguous regex escape. */
function unicodeEscape(character: string): string {
  return `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
}
