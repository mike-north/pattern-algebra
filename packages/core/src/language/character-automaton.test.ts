import { describe, expect, it } from 'vitest'

import { AutomatonLimitError } from '../types'
import {
  allCharacterLanguage,
  characterComplement,
  characterDifference,
  characterIntersection,
  characterIsEmpty,
  characterUnion,
  compileCharacterAutomaton,
  findCharacterWitness,
  testCharacterAutomaton,
} from './index'

describe('character-language automata', () => {
  it('compiles immutable full-string languages over UTF-16 strings', () => {
    const language = compileCharacterAutomaton(String.raw`(?:foo|bar)\d`)

    expect(Object.isFrozen(language)).toBe(true)
    expect(language.nodeCount).toBeGreaterThan(0)
    expect(testCharacterAutomaton(language, 'foo1')).toBe(true)
    expect(testCharacterAutomaton(language, 'bar9')).toBe(true)
    expect(testCharacterAutomaton(language, 'prefix foo1')).toBe(false)
  })

  it('computes union, intersection, difference, and complement exactly', () => {
    const allScripts = compileCharacterAutomaton(String.raw`.*\.(?:js|ts)`)
    const testFiles = compileCharacterAutomaton(String.raw`test-.*`)
    const javascript = compileCharacterAutomaton(String.raw`.*\.js`)

    const union = characterUnion(testFiles, javascript)
    const intersection = characterIntersection(allScripts, javascript)
    const difference = characterDifference(allScripts, javascript)
    const complement = characterComplement(javascript)

    expect(testCharacterAutomaton(union, 'test-helper')).toBe(true)
    expect(testCharacterAutomaton(union, 'index.js')).toBe(true)
    expect(testCharacterAutomaton(intersection, 'index.js')).toBe(true)
    expect(testCharacterAutomaton(intersection, 'index.ts')).toBe(false)
    expect(testCharacterAutomaton(difference, 'index.ts')).toBe(true)
    expect(testCharacterAutomaton(difference, 'index.js')).toBe(false)
    expect(testCharacterAutomaton(complement, 'index.ts')).toBe(true)
    expect(testCharacterAutomaton(complement, 'index.js')).toBe(false)
  })

  it('reports emptiness and returns witnesses from the same language', () => {
    const empty = compileCharacterAutomaton('[]')
    const nonEmpty = compileCharacterAutomaton('a|b')

    expect(characterIsEmpty(empty)).toBe(true)
    expect(findCharacterWitness(empty)).toBeUndefined()

    const witness = findCharacterWitness(nonEmpty)
    expect(witness).toBeDefined()
    expect(testCharacterAutomaton(nonEmpty, witness!)).toBe(true)
  })

  it('supports explicit search-language prefixes and suffixes', () => {
    const search = compileCharacterAutomaton('needle', { allowPrefix: true, allowSuffix: true })

    expect(testCharacterAutomaton(search, 'prefix needle suffix')).toBe(true)
    expect(testCharacterAutomaton(search, 'prefix only')).toBe(false)
  })

  it('fails closed for foreign handles, alphabet mismatches, and node limits', () => {
    const forged = { maxCharacter: 0xffff, nodeCount: 1 }
    const ascii = allCharacterLanguage({ maxCharacter: 0x7f })
    const utf16 = compileCharacterAutomaton('a')

    expect(() => testCharacterAutomaton(forged as never, 'a')).toThrow(TypeError)
    expect(() => characterUnion(ascii, utf16)).toThrow(RangeError)
    expect(() => compileCharacterAutomaton('(?:a|b|c){5}', { maxNodes: 1 })).toThrow(AutomatonLimitError)
  })
})
