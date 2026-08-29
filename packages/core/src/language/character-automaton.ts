/**
 * Exact regular-language operations over JavaScript UTF-16 strings.
 *
 * This module is intentionally the only place where the refa implementation
 * is visible. The exported `CharacterAutomaton` is an opaque handle, which
 * lets the rest of the package use stable project-owned types while retaining
 * refa's symbolic character-set transitions internally.
 *
 * @packageDocumentation
 */

import { DFA, JS, NFA, TooManyNodesError, Transformers, Words, transform, type Char, type NodeFactory } from 'refa'
import { AutomatonLimitError } from '../types'
import type {
  CharacterAllOptions,
  CharacterAutomaton,
  CharacterOperationOptions,
  CharacterRegexCompileOptions,
  CharacterRegexLiteral,
  CharacterRegexSource,
} from '../types/language'

/** Default maximum number of nodes created by one character-language operation. */
export const DEFAULT_CHARACTER_MAX_NODES = 10_000

/** Maximum UTF-16 code unit in the default character alphabet. */
export const DEFAULT_CHARACTER_MAX = 0xffff

interface InternalAutomaton {
  readonly dfa: DFA
  readonly maxCharacter: number
}

const implementations = new WeakMap<CharacterAutomaton, InternalAutomaton>()

interface NodeBudget {
  readonly limit: number
  created: number
}

function createBudget(limit: number | undefined): NodeBudget {
  const maxNodes = limit ?? DEFAULT_CHARACTER_MAX_NODES
  if (maxNodes !== Infinity && (!Number.isInteger(maxNodes) || maxNodes < 1)) {
    throw new RangeError(`maxNodes must be a positive integer or Infinity; received ${maxNodes}`)
  }
  return { limit: maxNodes, created: 0 }
}

function maxNodesOf(options: { readonly maxNodes?: number; readonly maxStates?: number }): number | undefined {
  return options.maxNodes ?? options.maxStates
}

function makeFactory<T>(budget: NodeBudget, createNode: () => T): NodeFactory<T> {
  return {
    createNode: () => {
      budget.created++
      if (budget.created > budget.limit) {
        throw new AutomatonLimitError(
          'DFA_STATE_LIMIT',
          `Character automaton construction exceeded limit of ${budget.limit} nodes.`,
          budget.limit,
          budget.created,
        )
      }
      return createNode()
    },
  }
}

function translateRefaLimit(error: unknown, limit: number | undefined): never {
  if (error instanceof AutomatonLimitError) throw error
  if (error instanceof TooManyNodesError) {
    const maxNodes = limit ?? DEFAULT_CHARACTER_MAX_NODES
    throw new AutomatonLimitError(
      'DFA_STATE_LIMIT',
      `Character automaton construction exceeded limit of ${maxNodes} nodes.`,
      maxNodes,
      maxNodes === Infinity ? Number.POSITIVE_INFINITY : maxNodes + 1,
    )
  }
  throw error
}

function withLimit<T>(limit: number | undefined, operation: () => T): T {
  try {
    return operation()
  } catch (error) {
    return translateRefaLimit(error, limit)
  }
}

function inputParts(source: CharacterRegexSource, options: CharacterRegexCompileOptions): CharacterRegexLiteral {
  if (source instanceof RegExp) {
    return { source: source.source, flags: options.flags ?? source.flags }
  }
  if (typeof source === 'string') {
    return { source, flags: options.flags ?? '' }
  }
  return { source: source.source, flags: options.flags ?? source.flags ?? '' }
}

function createHandle(dfa: DFA, maxCharacter: number): CharacterAutomaton {
  const handle = Object.freeze({
    maxCharacter,
    nodeCount: dfa.countNodes(),
  }) as CharacterAutomaton
  implementations.set(handle, { dfa, maxCharacter })
  return handle
}

function getImplementation(automaton: CharacterAutomaton): InternalAutomaton {
  const implementation = implementations.get(automaton)
  if (!implementation) {
    throw new TypeError('The value is not a CharacterAutomaton created by this package.')
  }
  return implementation
}

function getMaxCharacter(options: CharacterRegexCompileOptions, parsedMaxCharacter: number): number {
  const maxCharacter = options.maxCharacter ?? parsedMaxCharacter
  if (!Number.isInteger(maxCharacter) || maxCharacter < 0) {
    throw new RangeError(`maxCharacter must be a non-negative integer; received ${maxCharacter}`)
  }
  if (parsedMaxCharacter > maxCharacter) {
    throw new RangeError(
      `The regex requires characters through 0x${parsedMaxCharacter.toString(16)}, ` +
        `but the configured alphabet ends at 0x${maxCharacter.toString(16)}.`,
    )
  }
  return maxCharacter
}

/**
 * Compile an assertion-free regular expression into an opaque DFA.
 *
 * `prefix` and `suffix` are regular-expression fragments concatenated to the
 * source before parsing. They are useful for expressing search languages as
 * `any* + source + any*` without introducing lookaround assertions.
 *
 * @throws AutomatonLimitError when parsing or automaton construction exceeds
 * the configured node limit.
 * @throws SyntaxError when the source is malformed.
 */
export function compileCharacterAutomaton(
  source: CharacterRegexSource,
  options: CharacterRegexCompileOptions = {},
): CharacterAutomaton {
  const input = inputParts(source, options)
  const prefix = options.allowPrefix ? String.raw`[\s\S]*` : (options.prefix ?? '')
  const suffix = options.allowSuffix ? String.raw`[\s\S]*` : (options.suffix ?? '')
  const assembledSource = `${prefix}${input.source}${suffix}`
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)

  return withLimit(maxNodes, () => {
    const parser = JS.Parser.fromLiteral({ source: assembledSource, flags: input.flags ?? '' })
    const parsed = parser.parse({
      assertions: 'parse',
      backreferences: 'throw',
      maxNodes: maxNodes ?? DEFAULT_CHARACTER_MAX_NODES,
    })
    // Word boundaries are regular, but NFA construction requires an
    // assertion-free expression. Apply them to adjacent character classes,
    // inline/remove conditions at the complete-input edges, and simplify the
    // result. Any residual assertion is rejected by NFA construction.
    let expression = transform(Transformers.simplify(), parsed.expression)
    expression = transform(Transformers.applyAssertions(), expression)
    expression = transform(Transformers.patternEdgeAssertions({ inline: true, remove: true }), expression)
    expression = transform(Transformers.applyAssertions(), expression)
    expression = transform(Transformers.simplify(), expression)
    const maxCharacter = getMaxCharacter(options, parsed.maxCharacter)
    const nfa = NFA.fromRegex(
      expression,
      { maxCharacter: maxCharacter as Char },
      { assertions: 'throw', unknowns: 'throw' },
      makeFactory(budget, () => new NFA.Node()),
    )
    const dfa = DFA.fromFA(
      nfa,
      makeFactory(budget, () => new DFA.Node()),
    )
    return createHandle(dfa, maxCharacter)
  })
}

/** Create an automaton accepting every string in the selected character alphabet. */
export function allCharacterLanguage(options: CharacterAllOptions = {}): CharacterAutomaton {
  const maxCharacter = options.maxCharacter ?? DEFAULT_CHARACTER_MAX
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)
  return withLimit(maxNodes, () =>
    createHandle(
      DFA.all(
        { maxCharacter: maxCharacter as Char },
        makeFactory(budget, () => new DFA.Node()),
      ),
      maxCharacter,
    ),
  )
}

function assertSameAlphabet(left: InternalAutomaton, right: InternalAutomaton): void {
  if (left.maxCharacter !== right.maxCharacter) {
    throw new RangeError(
      `Character automata must use the same maximum character; received ${left.maxCharacter} and ${right.maxCharacter}.`,
    )
  }
}

/** Return a new automaton accepting the union of two languages. */
export function characterUnion(
  left: CharacterAutomaton,
  right: CharacterAutomaton,
  options: CharacterOperationOptions = {},
): CharacterAutomaton {
  const a = getImplementation(left)
  const b = getImplementation(right)
  assertSameAlphabet(a, b)
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)
  return withLimit(maxNodes, () => {
    const nfa = NFA.fromFA(
      a.dfa,
      makeFactory(budget, () => new NFA.Node()),
    )
    nfa.union(
      b.dfa,
      makeFactory(budget, () => new NFA.Node()),
    )
    const dfa = DFA.fromFA(
      nfa,
      makeFactory(budget, () => new DFA.Node()),
    )
    return createHandle(dfa, a.maxCharacter)
  })
}

/** Return a new automaton accepting the intersection of two languages. */
export function characterIntersection(
  left: CharacterAutomaton,
  right: CharacterAutomaton,
  options: CharacterOperationOptions = {},
): CharacterAutomaton {
  const a = getImplementation(left)
  const b = getImplementation(right)
  assertSameAlphabet(a, b)
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)
  return withLimit(maxNodes, () =>
    createHandle(
      DFA.fromIntersection(
        a.dfa,
        b.dfa,
        makeFactory(budget, () => new DFA.Node()),
      ),
      a.maxCharacter,
    ),
  )
}

/** Return a new automaton accepting the complement of a language. */
export function characterComplement(
  automaton: CharacterAutomaton,
  options: CharacterOperationOptions = {},
): CharacterAutomaton {
  const source = getImplementation(automaton)
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)
  return withLimit(maxNodes, () => {
    const copy = source.dfa.copy(makeFactory(budget, () => new DFA.Node()))
    copy.complement(makeFactory(budget, () => new DFA.Node()))
    return createHandle(copy, source.maxCharacter)
  })
}

/** Return a new automaton accepting `left \ right`. */
export function characterDifference(
  left: CharacterAutomaton,
  right: CharacterAutomaton,
  options: CharacterOperationOptions = {},
): CharacterAutomaton {
  const a = getImplementation(left)
  const b = getImplementation(right)
  assertSameAlphabet(a, b)
  const maxNodes = maxNodesOf(options)
  const budget = createBudget(maxNodes)
  return withLimit(maxNodes, () => {
    const rightComplement = b.dfa.copy(makeFactory(budget, () => new DFA.Node()))
    rightComplement.complement(makeFactory(budget, () => new DFA.Node()))
    const difference = DFA.fromIntersection(
      a.dfa,
      rightComplement,
      makeFactory(budget, () => new DFA.Node()),
    )
    return createHandle(difference, a.maxCharacter)
  })
}

/** Test a UTF-16 JavaScript string against a character automaton. */
export function testCharacterAutomaton(automaton: CharacterAutomaton, value: string): boolean {
  const implementation = getImplementation(automaton)
  if (implementation.maxCharacter > DEFAULT_CHARACTER_MAX) {
    throw new RangeError('testCharacterAutomaton accepts UTF-16 alphabets only.')
  }
  return implementation.dfa.test(Words.fromStringToUTF16(value))
}

/** Return whether a character automaton accepts no strings. */
export function characterIsEmpty(automaton: CharacterAutomaton): boolean {
  return getImplementation(automaton).dfa.isEmpty
}

/**
 * Return a shortest, readable UTF-16 witness, or `undefined` for the empty
 * language.
 */
export function findCharacterWitness(automaton: CharacterAutomaton): string | undefined {
  const implementation = getImplementation(automaton)
  const next = implementation.dfa.wordSets()[Symbol.iterator]().next()
  if (next.done) return undefined
  const word = Words.pickMostReadableWord(next.value)
  return implementation.maxCharacter <= DEFAULT_CHARACTER_MAX
    ? Words.fromUTF16ToString(word)
    : Words.fromUnicodeToString(word)
}
