import { expectAssignable, expectError, expectType } from 'tsd'
import {
  analyzePatterns,
  checkContainment,
  compilePattern,
  isEmpty,
  parsePattern,
  patternIntersect,
  version,
} from '@dist/index.js'
import type { CompiledPathLanguage, PathContainmentExplanation } from '@dist/index.js'

// Basic type test - verify version export is assignable to string
expectAssignable<string>(version)

const glob = compilePattern(parsePattern('*.ts'))
expectType<'glob'>(glob.syntax)

const pathContainment = checkContainment(glob, glob)
expectType<'path'>(pathContainment.explanation.domain)

const pathAnalysis = analyzePatterns(glob, glob)
expectType<PathContainmentExplanation>(pathAnalysis.containment.explanation)

const globIntersection = patternIntersect(glob, glob)
expectAssignable<CompiledPathLanguage>(globIntersection)
expectType<'computed'>(globIntersection.syntax)
expectError(globIntersection.automaton)
expectError(globIntersection.ast)

// Opaque character automata must only be obtainable from this package.
expectError(isEmpty({ maxCharacter: 0xffff, nodeCount: 1 }))
