import { describe, expect, it } from 'vitest'

import {
  applyQuickReject,
  compilePattern,
  findWitness,
  isEmpty,
  matchPath,
  matchPathDirect,
  parsePattern,
  patternComplement,
  patternIntersect,
} from '..'

/** Compile a source glob through the public path-language API. */
function pathPattern(source: string) {
  return compilePattern(parsePattern(source))
}

describe('exact glob languages', () => {
  it('does not let a wildcard-only segment match the root path', () => {
    const wildcard = pathPattern('*')

    expect(matchPath('/', wildcard)).toBe(false)
    expect(matchPath('/file', wildcard)).toBe(true)
  })

  it('preserves overlapping literal and wildcard branches', () => {
    const pattern = pathPattern('{foo/bar,f*/baz}')

    expect(matchPath('/foo/bar', pattern)).toBe(true)
    expect(matchPath('/foo/baz', pattern)).toBe(true)
  })

  it('treats a trailing globstar as matching zero segments', () => {
    expect(matchPath('/src', pathPattern('src/**'))).toBe(true)
    expect(matchPath('/src/index.ts', pathPattern('src/**'))).toBe(true)
    expect(matchPath('/', pathPattern('**'))).toBe(true)
  })

  it('complements a negated path pattern by language rather than its source flag', () => {
    const complement = patternComplement(pathPattern('!src/index.ts'))

    expect(matchPath('/src/index.ts', complement)).toBe(true)
    expect(matchPath('/src/other.ts', complement)).toBe(false)
  })

  it('proves a wildcard-extension intersection is empty', () => {
    const intersection = patternIntersect(pathPattern('*.js'), pathPattern('*.ts'))

    expect(isEmpty(intersection.language)).toBe(true)
    expect(findWitness(intersection.language)).toBeUndefined()
  })

  it('agrees with direct glob matching over a deterministic path corpus', () => {
    const sources = ['src', '*.ts', 'src/**', 'src/**/index.?s', '{src,lib}/[a-z]*.ts', '!**/*.test.ts']
    const paths = [
      '/',
      '/src',
      '/src/index.ts',
      '/src/index.js',
      '/src/lib/index.ts',
      '/lib/a.ts',
      '/lib/Z.ts',
      '/foo.test.ts',
      '/nested/foo.test.ts',
    ]

    for (const source of sources) {
      const parsed = parsePattern(source)
      const compiled = compilePattern(parsed)
      for (const path of paths) {
        expect(matchPath(path, compiled), `${source} against ${path}`).toBe(matchPathDirect(path, parsed))
      }
    }
  })

  it('keeps legacy quick-reject metadata conservative for negation and globstars', () => {
    const trailingGlobstar = pathPattern('src/**')
    const negated = pathPattern('!*.test.ts')

    expect(applyQuickReject('/src', trailingGlobstar.quickReject)).toBe(true)
    expect(applyQuickReject('/foo.ts', negated.quickReject)).toBe(true)
  })
})
