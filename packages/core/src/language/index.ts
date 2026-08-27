/** Character-language automata and exact set operations. @packageDocumentation */

export {
  DEFAULT_CHARACTER_MAX_NODES,
  DEFAULT_CHARACTER_MAX,
  allCharacterLanguage,
  characterComplement,
  characterDifference,
  characterIntersection,
  characterIsEmpty,
  characterUnion,
  compileCharacterAutomaton,
  findCharacterWitness,
  testCharacterAutomaton,
} from './character-automaton'

export type {
  CharacterAllOptions,
  CharacterAutomaton,
  CharacterOperationOptions,
  CharacterRegexCompileOptions,
  CharacterRegexLiteral,
  CharacterRegexSource,
} from '../types/language'
