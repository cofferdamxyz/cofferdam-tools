# cofferdam-tools

The Cofferdam tool surface, written once for every consumer: an agent on the server, a hosted chat, an MCP connector, a
console and a mobile app all speak the same tools the same way.

- **`@cofferdam/tools`** (the repository root's `package.json`, sources in `packages/tools`): pure TypeScript, no runtime dependency, no React, no `node:*`, no
  `cloudflare:*`. The catalogue of tool specs (name, description, mark, JSON Schema in and out, text form), grants,
  the identifier scan every result passes, the card documents and their readers, one action vocabulary, the agent
  loop's pure half (tool definitions, answer parsing, the policy, loop guards, prompt fragments) and Code Mode: the
  `cofferdam.*` TypeScript declarations generated from the specs (`generated/cofferdam.d.ts`) and a thin sandbox
  wrapper over a Cloudflare Worker Loader binding the host passes in.
- **`@cofferdam/cards`** (`packages/cards`): the React Native views that draw the card documents, with React and React
  Native as peers. Cards depend on tools, never the reverse.

The pattern: a tool is a spec here and an executor on the server. The server is the only place a tool runs; every
call, including each call generated code makes inside the sandbox, goes through the server's one gateway (grant,
policy, schema, limits, identifier scan in and out). No tool has a `write` mark: tools read, and drafts return a
proposal the person confirms in the app. The sandbox has no network, no environment and no identity: generated code
sees one object, `cofferdam`, whose functions forward the tool name and JSON arguments to the host.

`nextHiringStepForDraft` is a pure function that names the next hiring step for a `job_draft` card and performs no
action. For a signed-in draft whose scope, start, mode and pay limits are settled, a host that found zero matches gets
`ask_continue`, a host whose search was unavailable gets `retry_search` and a host with no search evidence gets
`research`. The host supplies its evidence with a fingerprint, never through a model tool argument, and it counts only
when that fingerprint equals `hiringDraftFingerprint` of the current card, so a changed fingerprint discards the
previous evidence and the step returns to `research`. When matches are present and the draft has no amount, a grounded
estimate leads to `review_estimate`, a step where the person reviews a suggestion that is never a binding quote. No step
posts a job, funds one or contacts a worker.

## Install

The repository root is the `@cofferdam/tools` package, so a consumer pins it by commit as a git dependency (yarn 1
cannot install a subfolder of a git repository):

```sh
yarn add @cofferdam/tools@github:cofferdamxyz/cofferdam-tools#<commit>
```

Its entry is `packages/tools/src/index.ts`, and `@cofferdam/tools/<path>` maps to `packages/tools/src/<path>.ts`.
`@cofferdam/cards` is not installed this way: an app links `packages/cards` by path, and provides `@cofferdam/tools`,
React and React Native, its peers (the app's Metro config and tsconfig `paths`). The workspace holding the
sources' scripts and dev dependencies is named `@cofferdam/tools-workspace`, so the workspace has one
`@cofferdam/tools`; nothing depends on that name.

## Develop

Yarn 1 workspaces:

```sh
yarn install
yarn test        # both packages
yarn typecheck   # @cofferdam/tools, sources and tests
yarn declarations  # regenerate generated/cofferdam.d.ts after changing a spec
```

Explicit `.ts` relative imports throughout `packages/tools`, so a consumer's TypeScript needs
`allowImportingTsExtensions` (with `noEmit`) or a bundler that resolves them.

Code Mode's `runCode` takes a `runId` from its host, unique per run: the loader id is
`cofferdam-codemode:<CONTRACT_VERSION>:<sha256 of the code>:<runId>`, so a warm isolate never serves a second run and
no state passes between runs. The id is opaque (`[A-Za-z0-9_-]`, 1 to 64 characters, never an identifier of a person)
and never enters the sandbox.

## Licence

Apache-2.0. Copyright 2026 Cofferdam Inc.
