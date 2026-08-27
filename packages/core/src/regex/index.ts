/** Raw-string regular-expression parsing, compilation, and matching. */

export { parseRegex } from './parser'
export type { RegexInput } from './parser'
export { compileRegex } from './compiler'
export { matchString } from './matcher'
export { RegexPatternError } from '../types/regex'
export type {
  CompiledRegexPattern,
  RegexCompileOptions,
  RegexDirectCompileOptions,
  RegexMatchMode,
  RegexParseOptions,
  RegexPattern,
} from '../types/regex'
