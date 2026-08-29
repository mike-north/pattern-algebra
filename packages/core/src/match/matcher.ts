/**
 * Path matching - matches paths against compiled patterns.
 * @packageDocumentation
 */

import type { CompiledPathLanguage, PathPattern } from '../types'
import { testCharacterAutomaton } from '../language'
import { normalizePath, pathToSegments, segmentsToPath, type PathContext } from './path-utils'
import { matchSegment } from './segment-matcher'

/**
 * Test if a path matches a compiled pattern.
 *
 * @param path - Absolute, normalized path (e.g., "/home/user/dev/foo.ts")
 * @param pattern - Compiled pattern
 * @returns true if path matches
 *
 * @public
 */
export function matchPath(path: string, pattern: CompiledPathLanguage): boolean {
  // Canonicalizing through segments preserves the existing convenience where
  // callers may omit the leading slash while giving mixed-domain algebra one
  // stable representation on which regex operands operate.
  const canonicalPath = segmentsToPath(pathToSegments(path))

  // The character language is the semantic authority. Legacy quick-reject
  // metadata is intentionally not consulted here: its minimum-length and
  // literal assumptions do not hold for negation or a zero-segment globstar.
  return testCharacterAutomaton(pattern.language, canonicalPath)
}

/**
 * Match a path with context (for ~ expansion and relative paths).
 *
 * @param path - Path to match (may be relative or contain ~)
 * @param pattern - Compiled pattern
 * @param context - Path context for normalization
 * @returns true if normalized path matches
 *
 * @public
 */
export function matchPathWithContext(path: string, pattern: CompiledPathLanguage, context: PathContext): boolean {
  const normalized = normalizePath(path, context)
  return matchPath(normalized, pattern)
}

/**
 * Match a path against a pattern AST directly (without compilation).
 *
 * This is less efficient than using compiled patterns but useful for one-off matching.
 *
 * @param path - Normalized path
 * @param pattern - Pattern AST
 * @returns true if path matches
 *
 * @public
 */
export function matchPathDirect(path: string, pattern: PathPattern): boolean {
  const segments = pathToSegments(path)
  const consumed = matchPatternNode(segments, 0, pattern.root)
  const matches = consumed === segments.length
  return pattern.isNegation ? !matches : matches
}

/**
 * Recursive pattern matching on segments.
 * Returns the number of segments consumed, or null if no match.
 */
function matchPatternNode(
  segments: readonly string[],
  startIndex: number,
  node: import('../types').PatternNode,
): number | null {
  if (node.type === 'sequence') {
    return matchSequence(segments, startIndex, node.segments)
  } else {
    // Alternation: try each branch
    for (const branch of node.branches) {
      const result = matchPatternNode(segments, startIndex, branch)
      if (result !== null) {
        return result
      }
    }
    return null
  }
}

/**
 * Match a sequence of segment patterns.
 */
function matchSequence(
  segments: readonly string[],
  startIndex: number,
  patterns: readonly import('../types').Segment[],
): number | null {
  return matchSequenceRecursive(segments, startIndex, patterns, 0)
}

function matchSequenceRecursive(
  segments: readonly string[],
  segIndex: number,
  patterns: readonly import('../types').Segment[],
  patIndex: number,
): number | null {
  // Base case: consumed all patterns
  if (patIndex >= patterns.length) {
    return segIndex === segments.length ? segIndex : null
  }

  const pattern = patterns[patIndex]

  if (pattern.type === 'globstar') {
    // Globstar: try consuming 0, 1, 2, ... segments
    for (let consume = 0; consume <= segments.length - segIndex; consume++) {
      const result = matchSequenceRecursive(segments, segIndex + consume, patterns, patIndex + 1)
      if (result !== null && result === segments.length) {
        return result
      }
    }
    return null
  }

  // Regular segment: must match current segment
  if (segIndex >= segments.length) {
    return null // No more segments to match
  }

  if (!matchSegment(segments[segIndex], pattern)) {
    return null
  }

  return matchSequenceRecursive(segments, segIndex + 1, patterns, patIndex + 1)
}
