# Fastest Nested JSON Flattener to Dotted CSV

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Mastomy2/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/Mastomy2/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

A least-CPU Node.js program that flattens a JSON array of nested objects
into a dotted-column CSV table: nested plain objects become `a.b.c`
columns, arrays stay compact JSON strings, null and missing fields are
empty cells, columns are sorted in JavaScript's default string order,
and fields are quoted only where RFC 4180 requires it (comma, quote, LF
or CR), with LF line ends throughout.

## How it is fast

- One `JSON.parse` of the whole input — no hand-written scanner.
- A path trie: each distinct key path is named and column-indexed once,
  so repeated rows never rebuild `user.address.city`-style strings.
  A dotted key and the nested path spelling the same column share one
  index, and null-prototype maps keep `__proto__`/`constructor` keys safe.
- Cells are stored once, already escaped CSV text, as per-row
  index/value pairs.
- Rendering adapts to density: sparse rows are insertion-sorted by
  column position and written with comma-gap slices; dense rows use a
  reusable buffer and native `join`. Output is written in chunks.

## Run it

```sh
node main.ts
```

Reads the single file in `/input/` (`<id>.in`) and writes `/output/<id>.out`.
Node.js standard library only, no network, no dependencies.

## Verified

Byte-exact against all five public examples in the bounty kit
(brief, edges, empty, no-columns, and the ~0.8 MB practice test),
plus edge cases for deep nesting, arrays, quoting, exponent numbers,
dotted keys, `__proto__` keys, sort order, unicode and mixed shapes.
