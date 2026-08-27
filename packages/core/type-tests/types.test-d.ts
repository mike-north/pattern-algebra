import { expectAssignable, expectError, expectType } from 'tsd'
import {
  analyzePatterns,
  checkContainment,
  compilePattern,
  compileRegex,
  isEmpty,
  matchString,
  parsePattern,
  parseRegex,
  patternDifference,
  patternIntersect,
  patternUnion,
  version,
} from '@dist/index.js'
import type { CompiledPathLanguage, CompiledStringPattern, PathContainmentExplanation } from '@dist/index.js'

// Basic type test - verify version export is assignable to string
expectAssignable<string>(version)

const glob = compilePattern(parsePattern('*.ts'))
expectType<'glob'>(glob.syntax)

const pathContainment = checkContainment(glob, glob)
expectType<'path'>(pathContainment.explanation.domain)

const pathAnalysis = analyzePatterns(glob, glob)
expectType<PathContainmentExplanation>(pathAnalysis.containment.explanation)

const regex = parseRegex('api')
const compiledRegex = compileRegex(regex)
const directRegex = compileRegex('api', { matchMode: 'full' })
const nativeRegex = compileRegex(/api/i)

expectType<ReturnType<typeof parseRegex>>(regex)
expectType<ReturnType<typeof compileRegex>>(compiledRegex)
expectType<ReturnType<typeof compileRegex>>(directRegex)
expectType<ReturnType<typeof compileRegex>>(nativeRegex)
expectType<boolean>(matchString('gh api', compiledRegex))
expectError(matchString('index.ts', glob))

const stringContainment = checkContainment(compiledRegex, compiledRegex)
expectType<'string'>(stringContainment.explanation.domain)

const mixedContainment = checkContainment(glob, compiledRegex)
expectType<'mixed'>(mixedContainment.explanation.domain)

expectAssignable<CompiledPathLanguage>(patternIntersect(glob, compiledRegex))
expectAssignable<CompiledStringPattern>(patternUnion(glob, compiledRegex))
expectAssignable<CompiledPathLanguage>(patternDifference(glob, compiledRegex))
expectAssignable<CompiledStringPattern>(patternDifference(compiledRegex, glob))

const globIntersection = patternIntersect(glob, glob)
expectAssignable<CompiledPathLanguage>(globIntersection)
expectType<'computed'>(globIntersection.syntax)
expectError(globIntersection.automaton)
expectError(globIntersection.ast)

// Opaque character automata must only be obtainable from this package.
expectError(isEmpty({ maxCharacter: 0xffff, nodeCount: 1 }))
