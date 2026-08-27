# @pattern-algebra/core

A TypeScript library for exact set algebra over glob path patterns and JavaScript-compatible regular-expression string languages. Designed for policy systems, safety tooling, build tools, and applications that need provable containment, overlap, and disjointness results.

## Features

- **Pattern Parsing**: Parse glob patterns with support for `*`, `**`, `?`, `[...]`, `{a,b}`, and negation
- **Regex Input**: Parse and compile regular expressions over arbitrary raw strings
- **Pattern Matching**: Efficiently match file paths against compiled patterns
- **Exact Algebra**: Perform intersection, union, complement, and difference with symbolic character automata
- **Exact Containment**: Prove subset, equality, overlap, and disjointness and return validated witnesses
- **Path Utilities**: Normalize paths, extract segments, and perform common path operations
- **Type-Safe**: Written in TypeScript with comprehensive type definitions

## Installation

```bash
# pnpm
pnpm add @pattern-algebra/core

# npm
npm install @pattern-algebra/core

# yarn
yarn add @pattern-algebra/core
```

## Quick Start

```typescript
import {
  parsePattern,
  compilePattern,
  matchPath,
  patternIntersect,
  patternUnion,
  checkContainment,
} from '@pattern-algebra/core'

// Parse and compile a pattern
const pattern = compilePattern(parsePattern('src/**/*.ts'))

// Match paths against the pattern
matchPath('/src/index.ts', pattern) // true
matchPath('/src/utils/helper.ts', pattern) // true
matchPath('/lib/index.ts', pattern) // false

// Combine patterns with set operations
const srcFiles = compilePattern(parsePattern('src/**'))
const tsFiles = compilePattern(parsePattern('**/*.ts'))

// Intersection: files matching BOTH patterns
const srcTsFiles = patternIntersect(srcFiles, tsFiles)
matchPath('/src/index.ts', srcTsFiles) // true
matchPath('/lib/index.ts', srcTsFiles) // false

// Union: files matching EITHER pattern
const combined = patternUnion(compilePattern(parsePattern('**/*.js')), compilePattern(parsePattern('**/*.ts')))
matchPath('/src/index.js', combined) // true
matchPath('/src/index.ts', combined) // true

// Check containment relationships
const result = checkContainment(compilePattern(parsePattern('src/index.ts')), compilePattern(parsePattern('src/*.ts')))
result.isSubset // true
result.relationship // 'subset'
```

## Regular-expression string languages

Regex patterns operate on raw JavaScript strings. Unlike glob patterns, they do not normalize paths or treat `/` specially.

```typescript
import { checkContainment, compileRegex, matchString, parseRegex } from '@pattern-algebra/core'

const comments = compileRegex(parseRegex(/gh\s+api\b.*\/pulls\/\d+\/comments/))

matchString('gh api repos/acme/widgets/pulls/42/comments', comments) // true
matchString('gh api repos/acme/widgets/pulls/not-a-number/comments', comments) // false

const specific = compileRegex(/^test-spec\.js$/)
const general = compileRegex(/^test-.*\.js$/)
checkContainment(specific, general).relationship // 'subset'
```

`parseRegex()` accepts regex source text or a `RegExp`. Source strings are not slash-delimited literals: pass `'foo'`, not `'/foo/'`. `compileRegex()` also accepts either input directly as a convenience.

### Match boundaries

- `matchMode: 'search'` is the default and matches native stateless `RegExp.test()` behavior.
- `matchMode: 'full'` requires the expression to consume the complete input.
- Outer `^` and `$` anchors constrain search mode. Internal or branch-local anchors are rejected.

```typescript
const search = compileRegex('api')
const full = compileRegex('api', { matchMode: 'full' })

matchString('gh api', search) // true
matchString('gh api', full) // false
```

### Supported regex dialect

The initial dialect supports literals, standard escapes, dot, character classes, groups, named groups, alternation, bounded and unbounded quantifiers, outer anchors, exactly eliminable word boundaries, and the `i` and `s` flags. Named and unnamed captures are matching syntax only; captures do not appear in algebra results.

The compiler rejects constructs that cannot be represented by the supported finite-automaton pipeline:

- lookahead and lookbehind;
- numeric and named backreferences;
- inline modifiers;
- internal or branch-local anchors and residual assertions;
- the `g`, `y`, `m`, `u`, and `v` flags.

Malformed syntax throws `RegexPatternError` with `code: 'INVALID_REGEX'`. Unsupported syntax throws the same typed error with `code: 'BANNED_FEATURE'` and a source `position` when available. Automaton construction is limited to 10,000 nodes by default; `maxStates` can lower or raise that budget, and a limit failure throws `AutomatonLimitError` with `code: 'DFA_STATE_LIMIT'`.

### Path and string domains

Compiled globs have `domain: 'path'`; compiled regexes have `domain: 'string'`. Mixed set operations use canonical leading-slash paths for the path operand:

- intersection is path-domain if either operand is path-domain;
- union is string-domain if either operand is string-domain;
- difference keeps the left operand's domain;
- complement stays in the operand's domain and path complements are restricted to canonical paths.

Use `matchPath()` for path-domain results and `matchString()` for string-domain results. TypeScript rejects the wrong matcher. `checkContainment()` and `analyzePatterns()` accept any two compiled languages and return explanations discriminated as `path`, `string`, or `mixed`.

Every set operation returns a `CompiledComputedPattern`. Its `language` handle is the sole semantic representation, while `operation` and `operands` retain provenance. Parsed glob ASTs, quick-reject filters, and the deprecated segment automaton remain available only on values returned directly by `compilePattern()`; computed results never fabricate those source-only fields.

## Pattern Syntax

### Basic Wildcards

- `*` - Matches any characters within a single path segment (does not cross `/`)

  ```typescript
  '*.ts' // matches: index.ts, helper.ts
  // does NOT match: src/index.ts

  'test-*-spec.js' // matches: test-unit-spec.js, test-integration-spec.js
  ```

- `?` - Matches exactly one character

  ```typescript
  'file?.ts' // matches: file1.ts, fileA.ts
  // does NOT match: file10.ts
  ```

- `**` - Globstar: matches zero or more path segments

  ```typescript
  'src/**/*.ts' // matches: src/index.ts, src/lib/util/helper.ts

  '**/*.test.ts' // matches: foo.test.ts, src/bar.test.ts, a/b/c/baz.test.ts
  ```

### Character Classes

- `[abc]` - Matches any character in the set

  ```typescript
  '[aeiou]*.txt' // matches: apple.txt, index.txt
  ```

- `[a-z]` - Matches any character in the range

  ```typescript
  'file[0-9].ts' // matches: file1.ts, file9.ts
  ```

- `[!abc]` - Matches any character NOT in the set
  ```typescript
  '[!.]*.ts' // matches files not starting with a dot
  ```

### Brace Expansion

- `{a,b,c}` - Matches any of the comma-separated alternatives

  ```typescript
  '*.{js,ts}' // matches: index.js, helper.ts

  'src/{lib,test}/**' // matches: src/lib/*, src/test/*
  ```

### Negation

- `!pattern` - Negates a pattern (typically used in arrays of patterns)
  ```typescript
  const pattern = parsePattern('!node_modules/**')
  ```

## API Reference

### Parsing

#### `parsePattern(source: string): PathPattern`

Parses a pattern string into an Abstract Syntax Tree (AST).

```typescript
import { parsePattern } from '@pattern-algebra/core'

const ast = parsePattern('src/**/*.ts')
// Returns AST representation of the pattern
```

#### `validatePattern(source: string): PatternError[]`

Validates a pattern and returns any errors found.

```typescript
import { validatePattern } from '@pattern-algebra/core'

const errors = validatePattern('src/[invalid')
if (errors.length > 0) {
  console.error('Invalid pattern:', errors)
}
```

#### `isValidPattern(source: string): boolean`

Checks if a pattern is valid.

```typescript
import { isValidPattern } from '@pattern-algebra/core'

if (isValidPattern('src/**/*.ts')) {
  // Pattern is valid
}
```

#### `expandBraces(source: string): string[]`

Expands brace patterns into multiple patterns.

```typescript
import { expandBraces } from '@pattern-algebra/core'

expandBraces('*.{js,ts}')
// Returns: ['*.js', '*.ts']

expandBraces('src/{lib,test}/**')
// Returns: ['src/lib/**', 'src/test/**']
```

### Compilation

#### `compilePattern(ast: PathPattern): CompiledPattern`

Compiles a parsed pattern into an efficient matching automaton.

```typescript
import { parsePattern, compilePattern } from '@pattern-algebra/core'

const pattern = compilePattern(parsePattern('src/**/*.ts'))
// Pattern is now ready for matching
```

### Regex parsing and compilation

#### `parseRegex(source: string | RegExp, options?): RegexPattern`

Validates supported regex syntax and records `flags` plus `matchMode` without compiling an automaton.

#### `compileRegex(pattern: RegexPattern, options?): CompiledRegexPattern`

Compiles a parsed regex into an exact raw-string language. As a convenience, `compileRegex()` also accepts a source string or `RegExp` directly.

```typescript
import { compileRegex, parseRegex } from '@pattern-algebra/core'

const parsed = parseRegex(/error:\s+\d+/i)
const compiled = compileRegex(parsed, { maxStates: 20_000 })
```

### Matching

#### `matchPath(path: string, pattern: CompiledPattern): boolean`

Matches a file path against a compiled pattern.

```typescript
import { parsePattern, compilePattern, matchPath } from '@pattern-algebra/core'

const pattern = compilePattern(parsePattern('src/**/*.ts'))

matchPath('/src/index.ts', pattern) // true
matchPath('/lib/index.ts', pattern) // false
```

**Note:** Paths should be normalized (use forward slashes, no leading `./`). Use `normalizePath()` if needed.

#### `matchString(input: string, pattern: CompiledStringPattern): boolean`

Matches a raw string without normalization, segmentation, or stateful `RegExp` flags.

```typescript
const pattern = compileRegex(/error:\s+\d+/i)
matchString('prefix ERROR: 42 suffix', pattern) // true
```

### Path Utilities

#### `PathContext`

The `PathContext` interface provides context for path resolution operations. It is used with `normalizePath()` to handle home directory expansion, relative path resolution, and project-relative paths.

```typescript
import type { PathContext } from '@pattern-algebra/core'

const context: PathContext = {
  homeDir: '/home/user', // User's home directory (for ~ expansion)
  cwd: '/home/user/project', // Current working directory
  projectRoot: '/home/user/project', // Optional: project root for project-relative patterns
}
```

**Properties:**

- `homeDir` (required): The user's home directory, used to expand `~` in paths
- `cwd` (required): The current working directory, used to resolve relative paths
- `projectRoot` (optional): The project root directory for project-relative pattern resolution

#### `normalizePath(path: string, context: PathContext): string`

Normalizes a file path by resolving `~`, `.`, and `..` segments, converting backslashes to forward slashes, and handling relative paths.

```typescript
import { normalizePath } from '@pattern-algebra/core'

const context = {
  homeDir: '/home/user',
  cwd: '/home/user/project',
}

normalizePath('./src/../lib/index.ts', context) // '/home/user/project/lib/index.ts'
normalizePath('src\\utils\\helper.ts', context) // '/home/user/project/src/utils/helper.ts'
normalizePath('~/Documents/file.txt', context) // '/home/user/Documents/file.txt'
```

#### `pathToSegments(path: string): string[]`

Splits a path into segments.

```typescript
import { pathToSegments } from '@pattern-algebra/core'

pathToSegments('/src/lib/index.ts') // ['src', 'lib', 'index.ts']
```

#### `segmentsToPath(segments: string[]): string`

Joins segments into a path.

```typescript
import { segmentsToPath } from '@pattern-algebra/core'

segmentsToPath(['src', 'lib', 'index.ts']) // 'src/lib/index.ts'
```

### Pattern Algebra (Set Operations)

#### `patternIntersect(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern`

Creates a pattern matching paths that match BOTH input patterns.

```typescript
import { parsePattern, compilePattern, patternIntersect, matchPath } from '@pattern-algebra/core'

const srcFiles = compilePattern(parsePattern('src/**'))
const tsFiles = compilePattern(parsePattern('**/*.ts'))
const srcTsFiles = patternIntersect(srcFiles, tsFiles)

matchPath('/src/index.ts', srcTsFiles) // true (matches both)
matchPath('/lib/index.ts', srcTsFiles) // false (only matches tsFiles)
matchPath('/src/index.js', srcTsFiles) // false (only matches srcFiles)
```

#### `patternUnion(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern`

Creates a pattern matching paths that match EITHER input pattern.

```typescript
import { parsePattern, compilePattern, patternUnion, matchPath } from '@pattern-algebra/core'

const jsFiles = compilePattern(parsePattern('**/*.js'))
const tsFiles = compilePattern(parsePattern('**/*.ts'))
const scriptFiles = patternUnion(jsFiles, tsFiles)

matchPath('/src/index.js', scriptFiles) // true
matchPath('/src/index.ts', scriptFiles) // true
matchPath('/src/style.css', scriptFiles) // false
```

#### `patternComplement(pattern: CompiledLanguage): CompiledComputedPattern`

Creates a pattern matching paths that do NOT match the input pattern.

```typescript
import { parsePattern, compilePattern, patternComplement, matchPath } from '@pattern-algebra/core'

const testFiles = compilePattern(parsePattern('**/*.test.ts'))
const nonTestFiles = patternComplement(testFiles)

matchPath('/src/index.ts', nonTestFiles) // true
matchPath('/src/index.test.ts', nonTestFiles) // false
```

**Note:** Complement patterns may have infinite representations. Use with care.

#### `patternDifference(a: CompiledLanguage, b: CompiledLanguage): CompiledComputedPattern`

Creates a pattern matching paths that match pattern A but NOT pattern B.

```typescript
import { parsePattern, compilePattern, patternDifference, matchPath } from '@pattern-algebra/core'

const allTs = compilePattern(parsePattern('**/*.ts'))
const testTs = compilePattern(parsePattern('**/*.test.ts'))
const nonTestTs = patternDifference(allTs, testTs)

matchPath('/src/index.ts', nonTestTs) // true
matchPath('/src/index.test.ts', nonTestTs) // false
```

### Containment Checking

#### `checkContainment(a: CompiledLanguage, b: CompiledLanguage): ContainmentResult`

Determines the relationship between two patterns.

```typescript
import { parsePattern, compilePattern, checkContainment } from '@pattern-algebra/core'

const specific = compilePattern(parsePattern('src/index.ts'))
const general = compilePattern(parsePattern('src/*.ts'))

const result = checkContainment(specific, general)

result.isSubset // true (every path matching specific also matches general)
result.isSuperset // false
result.isEqual // false
result.relationship // 'subset'
```

**Possible relationships:**

- `'equal'` - Patterns match exactly the same set of paths
- `'subset'` - Pattern A matches a subset of pattern B's paths
- `'superset'` - Pattern A matches a superset of pattern B's paths
- `'overlapping'` - Languages have common inputs but neither contains the other
- `'disjoint'` - Patterns have no common paths

#### `areEquivalent(a: CompiledPattern, b: CompiledPattern): boolean`

Checks if two patterns match exactly the same set of paths.

```typescript
import { parsePattern, compilePattern, areEquivalent } from '@pattern-algebra/core'

const p1 = compilePattern(parsePattern('src/**/*.ts'))
const p2 = compilePattern(parsePattern('src/**/*.ts'))

areEquivalent(p1, p2) // true
```

#### `hasOverlap(a: CompiledPattern, b: CompiledPattern): boolean`

Checks if two patterns have any common paths.

```typescript
import { parsePattern, compilePattern, hasOverlap } from '@pattern-algebra/core'

const ts = compilePattern(parsePattern('**/*.ts'))
const js = compilePattern(parsePattern('**/*.js'))

hasOverlap(ts, js) // false (disjoint file extensions)
```

#### `areDisjoint(a: CompiledPattern, b: CompiledPattern): boolean`

Checks if two patterns have no common paths.

```typescript
import { parsePattern, compilePattern, areDisjoint } from '@pattern-algebra/core'

const src = compilePattern(parsePattern('src/**'))
const lib = compilePattern(parsePattern('lib/**'))

areDisjoint(src, lib) // true (different directories)
```

#### `analyzePatterns(a: CompiledLanguage, b: CompiledLanguage): PatternAnalysis`

Analyzes multiple patterns to find overlaps, redundancies, and gaps.

```typescript
import { parsePattern, compilePattern, analyzePatterns } from '@pattern-algebra/core'

const typescript = compilePattern(parsePattern('src/**/*.ts'))
const source = compilePattern(parsePattern('src/**'))
const analysis = analyzePatterns(typescript, source)

analysis.intersection.isEmpty // false
analysis.aMinusB.isEmpty // true
```

## Advanced Usage

### Working with Automata

Compiled values expose an opaque `language` handle used by exact matching and high-level algebra. The older segment-automaton fields and functions remain available for compatibility, but they are not the semantic authority for containment or mixed regex/glob operations:

```typescript
import {
  parsePattern,
  compilePattern,
  buildAutomaton,
  determinize,
  intersect,
  union,
  complement,
  isEmpty,
  findWitness,
} from '@pattern-algebra/core'

const pattern = compilePattern(parsePattern('src/**/*.ts'))

// Legacy compatibility: build a segment NFA
const nfa = buildAutomaton(pattern.ast)

// Convert to DFA for faster matching
const dfa = determinize(nfa)

// Check if a pattern matches nothing
const empty = compilePattern(parsePattern('*.{js,ts}'))
const intersection = intersect(empty.automaton, compilePattern(parsePattern('*.css')).automaton)
isEmpty(intersection) // true (no files can be both .js/.ts AND .css)

// Exact witness from the character language
const witness = findWitness(pattern.language)
// Returns a matching canonical path, or undefined if the language is empty
```

### Quick Reject Filters

Source glob patterns retain conservative quick-reject metadata for compatibility and diagnostics:

```typescript
import { compilePattern, parsePattern, applyQuickReject } from '@pattern-algebra/core'

const pattern = compilePattern(parsePattern('src/**/*.ts'))

// Quick check before full automaton matching
const path = '/lib/index.js'
if (!applyQuickReject(path, pattern.quickReject)) {
  // Definitely cannot match this positive source glob.
} else {
  // Might match; use matchPath() for the exact answer.
}
```

`matchPath()` intentionally relies on the exact character language rather than this metadata. Negated patterns do not publish positive quick-reject constraints, and globstar minimum-length constraints are omitted so the filter remains conservative.

Quick-reject metadata can include:

- Minimum/maximum segment count
- Required file extensions
- Required prefixes/suffixes
- Required path segments

## Use Cases

### Policy Systems

```typescript
// Define access control policies as patterns
const readPolicy = compilePattern(parsePattern('public/**'))
const writePolicy = compilePattern(parsePattern('public/{uploads,temp}/**'))

// Check if a path is allowed
function canRead(path: string): boolean {
  return matchPath(path, readPolicy)
}

function canWrite(path: string): boolean {
  return matchPath(path, writePolicy)
}

// Find overlapping permissions
const overlap = patternIntersect(readPolicy, writePolicy)
```

### Build Systems

```typescript
// Define source patterns
const sourceFiles = patternUnion(
  compilePattern(parsePattern('src/**/*.ts')),
  compilePattern(parsePattern('lib/**/*.ts')),
)

const testFiles = compilePattern(parsePattern('**/*.test.ts'))

// Production files = source files - test files
const prodFiles = patternDifference(sourceFiles, testFiles)

// Check which files to include in build
function shouldBuild(path: string): boolean {
  return matchPath(path, prodFiles)
}
```

### Linter Configuration Analysis

```typescript
// Check if .eslintignore patterns overlap with lint targets
const lintTargets = compilePattern(parsePattern('src/**/*.{js,ts}'))
const ignored = compilePattern(parsePattern('src/generated/**'))

const result = checkContainment(ignored, lintTargets)

if (result.relationship === 'subset') {
  console.log('Some lint targets are ignored')
} else if (result.relationship === 'disjoint') {
  console.log('No overlap between targets and ignored files')
}
```

## How It Works

@pattern-algebra/core uses one exact symbolic character-automaton backend for glob and regex languages:

1. **Parsing**: Glob and regex inputs are validated into syntax-specific representations.
2. **Lowering**: Globs become regex-shaped character languages over canonical leading-slash paths; regexes remain raw-string languages.
3. **Compilation**: `refa` builds immutable UTF-16 DFAs behind a project-owned opaque handle.
4. **Matching and algebra**: Matching, union, intersection, complement, and difference all use those exact languages.
5. **Containment**: `A ⊆ B` is proved by checking whether `A \ B` is empty; witnesses come from the same difference/intersection automata.

### Performance Optimizations

- **Symbolic character sets**: Transitions represent ranges rather than enumerating all UTF-16 values.
- **Immutable operations**: Algebra never mutates a caller's compiled language.
- **Bounded construction**: Parser and automaton node budgets fail closed with structured errors.
- **Conservative metadata**: Legacy glob filters remain optional optimizations and never decide exact results.

## License

MIT

## Contributing

Contributions are welcome! Please see the [repository](https://github.com/mike-north/pattern-algebra) for guidelines.

## Related Projects

- [@pattern-algebra/cli](https://github.com/mike-north/pattern-algebra) - Command-line interface for pattern operations
- [@pattern-algebra/policy](https://github.com/mike-north/pattern-algebra) - Policy evaluation engine built on @pattern-algebra/core
