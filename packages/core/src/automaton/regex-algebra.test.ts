import { describe, expect, it } from 'vitest'
import {
  analyzePatterns,
  areDisjoint,
  areEquivalent,
  checkContainment,
  compilePattern,
  compileRegex,
  findWitness,
  hasOverlap,
  isEmpty,
  matchPath,
  matchString,
  parsePattern,
  parseRegex,
  patternComplement,
  patternDifference,
  patternIntersect,
  patternUnion,
} from '..'

/** Compile an existing glob/path pattern using the public API. */
function pathPattern(source: string) {
  return compilePattern(parsePattern(source))
}

/** Compile a JavaScript-compatible regex language using the public API. */
function stringPattern(source: string) {
  return compileRegex(parseRegex(source, { matchMode: 'full' }))
}

describe('regex string-language algebra', () => {
  describe('matching', () => {
    it('matches raw command strings with JavaScript RegExp search semantics', () => {
      const covers = compileRegex(parseRegex(/gh\s+api\b.*\/pulls\/\d+\/comments/))

      expect(matchString('gh api repos/example/pulls/42/comments', covers)).toBe(true)
      expect(matchString('prefix gh  api repos/example/pulls/42/comments --paginate', covers)).toBe(true)
      expect(matchString('gh api repos/example/pulls/not-a-number/comments', covers)).toBe(false)
      expect(matchString('git api repos/example/pulls/42/comments', covers)).toBe(false)
    })

    it('does not let repeated matching become stateful', () => {
      const covers = compileRegex(parseRegex(/foo/i))

      expect([1, 2, 3].map(() => matchString('FOO', covers))).toEqual([true, true, true])
    })
  })

  describe('exact set operations', () => {
    it('finds overlap that canned samples can miss', () => {
      const testFiles = stringPattern('^test-.*\\.js$')
      const specFiles = stringPattern('^.*-spec\\.js$')
      const intersection = patternIntersect(testFiles, specFiles)

      expect(matchString('test-spec.js', intersection)).toBe(true)
      const witness = findWitness(intersection.language)
      expect(witness).toBeDefined()
      expect(matchString(witness!, testFiles)).toBe(true)
      expect(matchString(witness!, specFiles)).toBe(true)
    })

    it('proves disjoint wildcard extensions and exposes an empty automaton', () => {
      const javascript = stringPattern('^.*\\.js$')
      const typescript = stringPattern('^.*\\.ts$')
      const intersection = patternIntersect(javascript, typescript)

      expect(isEmpty(intersection.language)).toBe(true)
      expect(findWitness(intersection.language)).toBeUndefined()
      expect(areDisjoint(javascript, typescript)).toBe(true)
      expect(matchString('index.js', intersection)).toBe(false)
      expect(matchString('index.ts', intersection)).toBe(false)
    })

    it('computes union without widening beyond either operand', () => {
      const javascript = stringPattern('^.*\\.js$')
      const typescript = stringPattern('^.*\\.ts$')
      const scripts = patternUnion(javascript, typescript)

      expect(matchString('index.js', scripts)).toBe(true)
      expect(matchString('index.ts', scripts)).toBe(true)
      expect(matchString('index.css', scripts)).toBe(false)
    })

    it('computes complement over the same string universe', () => {
      const javascript = stringPattern('^.*\\.js$')
      const nonJavascript = patternComplement(javascript)

      expect(matchString('index.js', nonJavascript)).toBe(false)
      expect(matchString('index.ts', nonJavascript)).toBe(true)
      expect(nonJavascript.domain).toBe('string')
    })

    it('computes difference and returns a validated counterexample', () => {
      const allTests = stringPattern('^test-(?:unit|spec)\\.js$')
      const specs = stringPattern('^test-spec\\.js$')
      const unitsOnly = patternDifference(allTests, specs)

      expect(matchString('test-unit.js', unitsOnly)).toBe(true)
      expect(matchString('test-spec.js', unitsOnly)).toBe(false)

      const witness = findWitness(unitsOnly.language)
      expect(witness).toBeDefined()
      expect(matchString(witness!, allTests)).toBe(true)
      expect(matchString(witness!, specs)).toBe(false)
    })
  })

  describe('containment and relationship classification', () => {
    it('proves strict containment and validates the reverse counterexample', () => {
      const specific = stringPattern('^test-spec\\.js$')
      const general = stringPattern('^test-.*\\.js$')
      const result = checkContainment(specific, general)

      expect(result.isSubset).toBe(true)
      expect(result.isSuperset).toBe(false)
      expect(result.isEqual).toBe(false)
      expect(result.hasOverlap).toBe(true)
      expect(result.relationship).toBe('subset')
      expect(result.explanation.domain).toBe('string')
      expect(hasOverlap(specific, general)).toBe(true)
      expect(result.reverseCounterexample).toBeDefined()
      expect(matchString(result.reverseCounterexample!, general)).toBe(true)
      expect(matchString(result.reverseCounterexample!, specific)).toBe(false)
    })

    it('discriminates path and mixed containment explanations', () => {
      const path = pathPattern('src/**')
      const string = stringPattern('^/src/.*$')

      expect(checkContainment(path, path).explanation.domain).toBe('path')
      expect(checkContainment(path, string).explanation.domain).toBe('mixed')
    })

    it('derives analysis examples from exact language operations', () => {
      const testFiles = stringPattern('^test-.*\\.js$')
      const specFiles = stringPattern('^.*-spec\\.js$')
      const analysis = analyzePatterns(testFiles, specFiles)

      expect(analysis.intersection.isEmpty).toBe(false)
      expect(analysis.intersection.examples).toHaveLength(1)
      expect(matchString(analysis.intersection.examples![0], testFiles)).toBe(true)
      expect(matchString(analysis.intersection.examples![0], specFiles)).toBe(true)

      expect(analysis.aMinusB.isEmpty).toBe(false)
      expect(matchString(analysis.aMinusB.examples![0], testFiles)).toBe(true)
      expect(matchString(analysis.aMinusB.examples![0], specFiles)).toBe(false)
    })

    it('classifies disjoint languages without relying on generated examples', () => {
      const javascript = stringPattern('^.*\\.js$')
      const typescript = stringPattern('^.*\\.ts$')
      const result = checkContainment(javascript, typescript)

      expect(result.relationship).toBe('disjoint')
      expect(result.hasOverlap).toBe(false)
      expect(result.isSubset).toBe(false)
      expect(result.isSuperset).toBe(false)
      expect(result.counterexample).toBeDefined()
      expect(result.reverseCounterexample).toBeDefined()
      expect(matchString(result.counterexample!, javascript)).toBe(true)
      expect(matchString(result.counterexample!, typescript)).toBe(false)
      expect(matchString(result.reverseCounterexample!, typescript)).toBe(true)
      expect(matchString(result.reverseCounterexample!, javascript)).toBe(false)
    })

    it('proves equality for equivalent but differently ordered alternatives', () => {
      const first = stringPattern('^(?:foo|bar)$')
      const second = stringPattern('^(?:bar|foo)$')
      const result = checkContainment(first, second)

      expect(result.isEqual).toBe(true)
      expect(result.relationship).toBe('equal')
      expect(areEquivalent(first, second)).toBe(true)
    })
  })

  describe('mixed path/string domains', () => {
    it('uses path domain for intersection when a path operand is present', () => {
      const path = pathPattern('src/**')
      const regex = stringPattern('^/src/.*$')
      const result = patternIntersect(path, regex)

      expect(result.domain).toBe('path')
      expect(matchPath('/src/generated/index.ts', result)).toBe(true)
      expect(matchPath('/lib/index.ts', result)).toBe(false)
    })

    it('uses string domain for union of path and string languages', () => {
      const path = pathPattern('src/**')
      const regex = stringPattern('^/generated/.*$')
      const result = patternUnion(path, regex)

      expect(result.domain).toBe('string')
      expect(matchString('/src/index.ts', result)).toBe(true)
      expect(matchString('/generated/schema.json', result)).toBe(true)
      expect(matchString('/lib/index.ts', result)).toBe(false)
    })

    it('keeps the left operand domain for difference', () => {
      const path = pathPattern('src/**')
      const regex = stringPattern('^/src/generated(?:/[^/]+)*$')

      const pathDifference = patternDifference(path, regex)
      const stringDifference = patternDifference(regex, path)

      expect(pathDifference.domain).toBe('path')
      expect(stringDifference.domain).toBe('string')
      expect(matchPath('/src/index.ts', pathDifference)).toBe(true)
      expect(matchPath('/src/generated/index.ts', pathDifference)).toBe(false)
      expect(isEmpty(stringDifference.language)).toBe(true)
      expect(matchString('/src/generated/index.ts', stringDifference)).toBe(false)
      expect(matchString('/generated/index.ts', stringDifference)).toBe(false)
    })

    it('keeps the operand domain for complement', () => {
      expect(patternComplement(pathPattern('src/**')).domain).toBe('path')
      expect(patternComplement(stringPattern('^src/.*$')).domain).toBe('string')
    })
  })
})
