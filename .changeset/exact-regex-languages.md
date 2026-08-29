---
'@pattern-algebra/core': minor
'pattern-algebra': minor
---

Add exact regular-expression string languages, mixed glob/regex set operations, stateless raw-string matching, and automaton-proved containment with validated witnesses.

Set operations now return computed character-language values rather than synthetic glob ASTs or segment automata. Directly compiled globs retain those legacy source fields, while derived values expose only exact language semantics and operation provenance.
