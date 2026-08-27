import { testCharacterAutomaton } from '../language'
import type { CompiledStringPattern } from '../types/compiled-language'

/**
 * Test a raw string against a compiled regular-expression pattern.
 *
 * Unlike `matchPath`, this function does not normalize or split the input;
 * slash characters, spaces, and newlines remain ordinary input characters.
 * The compiled language already contains the selected search/full boundary
 * semantics.
 *
 * @param input - Raw string to test.
 * @param pattern - Compiled raw-string regex pattern.
 * @returns Whether the input belongs to the compiled language.
 * @public
 */
export function matchString(input: string, pattern: CompiledStringPattern): boolean {
  return testCharacterAutomaton(pattern.language, input)
}
