import { describe, expect, it } from 'vitest'

import { AutomatonLimitError, compileRegex, matchString, parseRegex, RegexPatternError } from '../index'
import type { RegexPattern } from '../index'

type RegexInput = string | RegExp

function compile(input: RegexInput, options?: Parameters<typeof parseRegex>[1]) {
  return compileRegex(parseRegex(input, options))
}

function expectRegexError(
  input: RegexInput,
  code: 'INVALID_REGEX' | 'BANNED_FEATURE',
  options?: Parameters<typeof parseRegex>[1],
) {
  try {
    compile(input, options)
  } catch (error) {
    expect(error).toMatchObject({ code })
    return
  }

  throw new Error(`Expected ${code} for regex ${String(input)}`)
}

describe('raw regular-expression patterns', () => {
  describe('parseRegex -> compileRegex -> matchString', () => {
    it('supports the documented direct compile overload for source and RegExp inputs', () => {
      const source = compileRegex('api')
      const expression = compileRegex(/api/i)

      expect(source.source).toBe('api')
      expect(source.flags).toBe('')
      expect(expression.flags).toBe('i')
      expect(matchString('gh api repos/acme/widgets', source)).toBe(true)
      expect(matchString('GH API repos/acme/widgets', expression)).toBe(true)
    })

    it('returns immutable parsed metadata and canonicalizes supported flags', () => {
      const parsed = parseRegex('api', { flags: 'si', matchMode: 'full' })

      expect(parsed).toEqual({ source: 'api', flags: 'is', matchMode: 'full' })
      expect(Object.isFrozen(parsed)).toBe(true)
    })

    it('matches the concrete toolsmith command pattern against an arbitrary raw string', () => {
      const pattern = compile(String.raw`gh\s+api\b.*/pulls/\d+/comments`)

      expect(matchString('please run gh api repos/acme/widgets/pulls/42/comments now', pattern)).toBe(true)
      expect(matchString('gh api repos/acme/widgets/pulls/42/files', pattern)).toBe(false)
    })

    it('uses search semantics by default', () => {
      const pattern = compile('api')

      expect(matchString('gh api repos/acme/widgets', pattern)).toBe(true)
      expect(matchString('gh pull repos/acme/widgets', pattern)).toBe(false)
    })

    it('applies search boundaries to the complete alternation', () => {
      const pattern = compile('a|b')

      expect(matchString('foo.bar', pattern)).toBe(true)
      expect(matchString('a12', pattern)).toBe(true)
      expect(matchString('quux', pattern)).toBe(false)
    })

    it('applies a leading anchor without adding a prefix search language', () => {
      const pattern = compile('^api')

      expect(matchString('api suffix', pattern)).toBe(true)
      expect(matchString('prefix api', pattern)).toBe(false)
    })

    it('applies a trailing anchor without adding a suffix search language', () => {
      const pattern = compile('api$')

      expect(matchString('prefix api', pattern)).toBe(true)
      expect(matchString('api suffix', pattern)).toBe(false)
    })

    it('supports explicit full-string matching', () => {
      const pattern = compile('api', { matchMode: 'full' })

      expect(matchString('api', pattern)).toBe(true)
      expect(matchString('gh api', pattern)).toBe(false)
    })

    it('does not split raw strings at slash characters', () => {
      const pattern = compile(String.raw`^gh api /repos/[^/]+$`)

      expect(matchString('gh api /repos/widgets', pattern)).toBe(true)
      expect(matchString('gh api /repos/widgets/extra', pattern)).toBe(false)
    })

    it('supports an empty match', () => {
      const pattern = compile('')

      expect(matchString('', pattern)).toBe(true)
      expect(matchString('non-empty', pattern)).toBe(true)
    })

    it('preserves case-insensitive and dotAll flags from RegExp input', () => {
      const insensitive = compile(/gh api/i)
      const dotAll = compile(/start.+end/s)

      expect(matchString('GH API', insensitive)).toBe(true)
      expect(matchString('start\nend', dotAll)).toBe(true)
    })

    it('treats named captures as matching sugar without exposing capture state', () => {
      const named = compile(/(?<verb>gh)\s+api/)
      const unnamed = compile(/gh\s+api/)

      expect(matchString('gh api', named)).toBe(true)
      expect(matchString('git api', named)).toBe(false)
      expect(matchString('gh api', unnamed)).toBe(true)
    })

    it('applies outer anchors for full matching without mutating the source expression', () => {
      const pattern = compile('gh api', { matchMode: 'full' })

      expect(matchString('gh api', pattern)).toBe(true)
      expect(matchString('before gh api', pattern)).toBe(false)
      expect(matchString('gh api after', pattern)).toBe(false)
    })

    it('can be called repeatedly without stateful RegExp behavior', () => {
      const pattern = compile(/api/i)

      expect([1, 2, 3, 4].map(() => matchString('GH API', pattern))).toEqual([true, true, true, true])
    })

    it('agrees with native RegExp.test over a deterministic supported corpus', () => {
      const expressions = [
        /api/,
        /^gh\s+api$/,
        /start.+end/s,
        /foo(?:bar|baz){1,2}/i,
        /\bapi\b/,
        /(?<tool>gh)\s+api/,
        /[^/]+\/pulls\/\d+/,
      ]
      const corpus = [
        '',
        'api',
        'gh api',
        'GH API',
        'prefix api suffix',
        'start\nend',
        'foobarbaz',
        'xapi',
        '/repos/widgets/pulls/42',
        'git status',
      ]

      for (const expression of expressions) {
        const pattern = compile(expression)
        for (const input of corpus) {
          expect(matchString(input, pattern), `${String(expression)} against ${JSON.stringify(input)}`).toBe(
            expression.test(input),
          )
        }
      }
    })
  })

  describe('rejected syntax and flags', () => {
    it('revalidates a structural RegexPattern before compiling it', () => {
      const forgedPattern: RegexPattern = { source: '^foo|bar', flags: '', matchMode: 'search' }

      expect(() => compileRegex(forgedPattern)).toThrow(
        expect.objectContaining<Partial<RegexPatternError>>({ code: 'BANNED_FEATURE' }),
      )
    })

    it.each([
      ['lookahead', /foo(?=bar)/],
      ['lookbehind', /(?<=foo)bar/],
      ['negative lookahead', /foo(?!bar)/],
      ['negative lookbehind', /(?<!foo)bar/],
      ['numeric backreference', /(foo)\1/],
      ['named backreference', /(?<word>foo)\k<word>/],
    ])('rejects %s with BANNED_FEATURE', (_name, input) => {
      expectRegexError(input, 'BANNED_FEATURE')
    })

    it('rejects malformed source with INVALID_REGEX', () => {
      try {
        parseRegex('(')
      } catch (error) {
        expect(error).toBeInstanceOf(RegexPatternError)
        expect(error).toMatchObject({ code: 'INVALID_REGEX' })
        return
      }

      throw new Error('Expected malformed regex to throw RegexPatternError')
    })

    it.each([
      ['internal anchor', 'foo^bar'],
      ['partially start-anchored alternation', '^foo|bar'],
      ['partially end-anchored alternation', 'foo|bar$'],
    ])('rejects %s with BANNED_FEATURE', (_name, input) => {
      expectRegexError(input, 'BANNED_FEATURE')
    })

    it.each(['g', 'y', 'm', 'u', 'v'])('rejects unsupported %s flag', (flag) => {
      expectRegexError('api', 'BANNED_FEATURE', { flags: flag })
    })

    it('fails closed with a structured error when the automaton budget is exceeded', () => {
      expect(() => compileRegex('(?:foo|bar)+', { maxStates: 1 })).toThrow(
        expect.objectContaining<Partial<AutomatonLimitError>>({ code: 'DFA_STATE_LIMIT', limit: 1 }),
      )
    })
  })
})
