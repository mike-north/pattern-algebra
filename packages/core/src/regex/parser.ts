import { AST, RegExpParser, visitRegExpAST } from '@eslint-community/regexpp'
import type { RegexMatchMode, RegexParseOptions, RegexPattern } from '../types/regex'
import { RegexPatternError } from '../types/regex'

/** Input accepted by the raw-string regex parser. */
export type RegexInput = string | RegExp

const SUPPORTED_FLAGS = new Set(['i', 's'])

/**
 * Parse and validate a raw-string regular expression.
 *
 * The parser deliberately validates the language boundary before compilation:
 * unsupported JavaScript features must not become opaque predicates in the
 * finite-automaton backend.
 *
 * @param input - Expression source or a native RegExp.
 * @param options - Flags and matching-boundary options for string sources.
 * @returns A validated, immutable regex pattern.
 * @throws RegexPatternError when syntax or supported-language validation fails.
 * @public
 */
export function parseRegex(input: RegexInput, options: RegexParseOptions = {}): RegexPattern {
  const source = typeof input === 'string' ? input : input.source

  if (typeof input !== 'string' && options.flags !== undefined && options.flags !== input.flags) {
    throw new RegexPatternError('INVALID_REGEX', 'Cannot override flags supplied by a RegExp input')
  }

  const flags = normalizeFlags(typeof input === 'string' ? (options.flags ?? '') : input.flags)
  const matchMode = options.matchMode ?? 'search'
  if (matchMode !== 'search' && matchMode !== 'full') {
    throw new RegexPatternError('INVALID_REGEX', `Unknown regex match mode: ${String(matchMode)}`)
  }

  // Let the platform validate escape syntax and flag combinations before the
  // AST walk, while retaining our own stable public error type.
  try {
    new RegExp(source, flags)
  } catch (error) {
    throw new RegexPatternError('INVALID_REGEX', error instanceof Error ? error.message : 'Invalid regular expression')
  }

  let pattern: AST.Pattern
  try {
    pattern = new RegExpParser({ ecmaVersion: 2025 }).parsePattern(source, 0, source.length, {
      unicode: false,
      unicodeSets: false,
    })
  } catch (error) {
    throw new RegexPatternError('INVALID_REGEX', error instanceof Error ? error.message : 'Invalid regular expression')
  }

  validatePatternAst(pattern, source)

  return Object.freeze({ source, flags, matchMode })
}

/** Normalize and validate the deliberately small v1 flag surface. */
function normalizeFlags(flags: string): string {
  const seen = new Set<string>()
  for (const flag of flags) {
    if (seen.has(flag)) {
      throw new RegexPatternError('INVALID_REGEX', `Duplicate regular-expression flag: ${flag}`)
    }
    seen.add(flag)
    if (!SUPPORTED_FLAGS.has(flag)) {
      throw new RegexPatternError(
        'BANNED_FEATURE',
        `Regular-expression flag '${flag}' is not supported; only 'i' and 's' are supported`,
      )
    }
  }

  // Native RegExp flags have a canonical ordering. Preserving it avoids two
  // equivalent RegExp inputs producing different public pattern metadata.
  return ['i', 's'].filter((flag) => seen.has(flag)).join('')
}

/** Reject non-regular constructs and anchors that are not expression edges. */
function validatePatternAst(pattern: AST.Pattern, source: string): void {
  visitRegExpAST(pattern, {
    onAssertionEnter(node: AST.Assertion) {
      if (node.kind === 'lookahead' || node.kind === 'lookbehind') {
        throw new RegexPatternError('BANNED_FEATURE', 'Lookaround assertions are not supported', node.start)
      }

      if (node.kind === 'start' && node.start !== 0) {
        throw new RegexPatternError(
          'BANNED_FEATURE',
          'The ^ anchor is only allowed at the start of the expression',
          node.start,
        )
      }
      if (node.kind === 'end' && node.end !== source.length) {
        throw new RegexPatternError(
          'BANNED_FEATURE',
          'The $ anchor is only allowed at the end of the expression',
          node.start,
        )
      }
      // Word-boundary assertions are retained for the refa simplification
      // pass. If they cannot be removed there, the compiler reports them as a
      // banned residual feature rather than silently changing their meaning.
    },
    onBackreferenceEnter(node: AST.Backreference) {
      throw new RegexPatternError('BANNED_FEATURE', 'Backreferences are not supported', node.start)
    },
    onModifiersEnter(node: AST.Modifiers) {
      throw new RegexPatternError('BANNED_FEATURE', 'Inline regular-expression modifiers are not supported', node.start)
    },
  })

  // An anchor at the edge of one top-level alternative is not an outer
  // anchor: `^foo|bar$` would otherwise silently anchor different branches.
  const alternatives = pattern.alternatives
  const starts = alternatives.map(
    (alternative) => alternative.elements[0]?.type === 'Assertion' && alternative.elements[0].kind === 'start',
  )
  const ends = alternatives.map((alternative) => {
    const element = alternative.elements[alternative.elements.length - 1]
    return element?.type === 'Assertion' && element.kind === 'end'
  })

  if (starts.some(Boolean) && !starts.every(Boolean)) {
    throw new RegexPatternError('BANNED_FEATURE', 'Start anchors must apply to every top-level alternative')
  }
  if (ends.some(Boolean) && !ends.every(Boolean)) {
    throw new RegexPatternError('BANNED_FEATURE', 'End anchors must apply to every top-level alternative')
  }
}

export type { RegexMatchMode, RegexParseOptions, RegexPattern }
