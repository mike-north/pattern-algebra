/**
 * Pattern Algebra - exact glob-path and regex-string language algebra.
 *
 * This package re-exports all functionality from `@pattern-algebra/core`.
 * Use this package for a simpler import path.
 *
 * @example
 * ```typescript
 * import { compilePattern, compileRegex, matchPath, matchString, parsePattern } from 'pattern-algebra'
 *
 * const pattern = compilePattern(parsePattern('src/**\/*.ts'))
 * matchPath('/src/index.ts', pattern) // true
 *
 * const command = compileRegex(/gh\s+api/)
 * matchString('gh api repos/acme/widgets', command) // true
 * ```
 *
 * @packageDocumentation
 */

export * from '@pattern-algebra/core'
