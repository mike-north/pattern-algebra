/**
 * Opaque finite automata for languages over JavaScript UTF-16 characters.
 *
 * The implementation deliberately does not expose the third-party automaton
 * implementation used internally. Consumers should use the operations in
 * `../language/character-automaton` instead of depending on representation
 * details.
 *
 * @public
 */

/** A source accepted by the character-language compiler. */
export type CharacterRegexSource = string | RegExp | CharacterRegexLiteral

/** A source/flags pair suitable for callers that do not want a RegExp object. */
export interface CharacterRegexLiteral {
  /** Assertion-free regular-expression source. */
  readonly source: string

  /** JavaScript regular-expression flags. */
  readonly flags?: string
}

/** Options for compiling one regular-expression language. */
export interface CharacterRegexCompileOptions {
  /** Flags to use when the source is a string or a source/flags object. */
  readonly flags?: string

  /** Regex source concatenated before `source` before parsing. */
  readonly prefix?: string

  /** Regex source concatenated after `source` before parsing. */
  readonly suffix?: string

  /** Maximum number of parser/automaton nodes permitted. @defaultValue 10000 */
  readonly maxNodes?: number

  /** Alias used by the high-level regex compiler. @defaultValue 10000 */
  readonly maxStates?: number

  /** Add an arbitrary UTF-16 prefix language before the expression. */
  readonly allowPrefix?: boolean

  /** Add an arbitrary UTF-16 suffix language after the expression. */
  readonly allowSuffix?: boolean

  /** Maximum character in the automaton alphabet. @defaultValue 0xffff */
  readonly maxCharacter?: number
}

/** Options for a character-language set operation. */
export interface CharacterOperationOptions {
  /** Maximum number of nodes the operation may create. @defaultValue 10000 */
  readonly maxNodes?: number

  /** Alias used by high-level set-operation callers. @defaultValue 10000 */
  readonly maxStates?: number
}

/** Options for creating the universal character language. */
export interface CharacterAllOptions {
  /** Maximum character in the automaton alphabet. @defaultValue 0xffff */
  readonly maxCharacter?: number

  /** Maximum number of nodes the operation may create. @defaultValue 10000 */
  readonly maxNodes?: number

  /** Alias used by high-level callers. @defaultValue 10000 */
  readonly maxStates?: number
}

/** Private nominal identity carried only by package-created handles. */
declare const characterAutomatonBrand: unique symbol

/**
 * An immutable, opaque finite automaton over character values.
 *
 * The default alphabet is JavaScript UTF-16 code units (`0x0000` through
 * `0xffff`). `nodeCount` is informational and is not a stable serialization
 * format.
 *
 * @public
 */
export interface CharacterAutomaton {
  /** Prevents structural construction outside this package. */
  readonly [characterAutomatonBrand]: true

  /** Maximum character accepted by this automaton's alphabet. */
  readonly maxCharacter: number

  /** Number of reachable implementation states. */
  readonly nodeCount: number
}
