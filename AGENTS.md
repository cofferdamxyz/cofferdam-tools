# AGENTS Instructions — cofferdam-tools

## Scope

The one Cofferdam tool surface ([decision 0134](../decisions/0134-one-cofferdam-tool-surface-and-code-mode.md), rules 2 and 12), public under Apache-2.0. The repository root `package.json` is the `@cofferdam/tools` package (decision 0134 question 15: consumers take it as a pinned git dependency, and yarn 1 cannot install a subfolder), its source and tests under `packages/tools`, a private yarn 1 workspace named `@cofferdam/tools-workspace` that holds only scripts and devDependencies; `packages/cards` is the second workspace:

- **`packages/tools` (the source of `@cofferdam/tools`), pure.** No React, no `node:*`, no `cloudflare:*`, no `Env`, no runtime dependency; explicit `.ts` relative imports only (`test/purity.test.ts` holds it). It holds:
  - `schema.ts` and `identifiers.ts`, moved verbatim from `cofferdam-api` `src/tools/` (the plane's files are one-line re-exports); the one `findIdentifier` every consumer runs;
  - `types.ts` (`ToolMark`, `BudgetClass`, `CardType`/`CardRef`, `CallOrigin` with `chat`, `connector`, `console`, `code`, `ToolAudience`, `ToolErrorCode` with `run_limit`, `ToolDescriptor`, `ToolResult`, `GrantClaim`, `ToolList`), `spec.ts` (`ToolSpec`, `describeSpec`), `grants.ts` (`checkGrant`, `scopeFor`, `companyOf`, `subjectOf`; `resolveGrant` stays on the plane);
  - `catalogue/`: one spec per tool, `CATALOGUE` (the plane's order), `GATED_CATALOGUE` (contract 1.1.0: `browse`, offered only behind the `COMPUTER_USE` flag and the `browse` grant scope, never in Code Mode; workspace decision 0136 C7), `CONTRACT_SPECS` (both), `CONTRACT_VERSION`, `CONTRACT_HISTORY` and `catalogueHash()` (over `CONTRACT_SPECS` by default; `CATALOGUE` alone still hashes as 1.0.0). `catalogue/browse.ts` also holds the per-action reader, the untrusted frame, `browseAllowed` and `offerForRun` (no person's data reads in a browsing run); `flags.ts` holds `COMPUTER_USE` and `X402_PAYMENTS` (off unless exactly `"on"`). A host that maps `CATALOGUE` to runners is unchanged until it maps `GATED_CATALOGUE` too;
  - `actions.ts`: one action vocabulary, the chat router's `CHAT_ACTIONS` and `hand_off`'s `HAND_OFF_INTENTS` derived from it, append-only;
  - `time.ts` (the person-scoped tools' Temporal helpers and reduced row types), `constants.ts` (`MIN_BUDGET_USD`, the job coins `JOB_COINS` with `MIN_PAY` and `coinOfRegion`, `REGION`, `ISO_DAY`), `hash.ts` (pure SHA-256 and stable JSON);
  - `cards/`: the card contract, strings, labels, registry and the `schedule@1`, `next_up@1`, `agent_run@1` (since 1.1.0 with the reasons `login_wanted`, `payment_wanted`, `browse_blocked`, `cancelled`, the trigger `resume` and an ask's optional `ref`), `web_sources@1`, `x402_payment@1` and `x402_receipt@1` documents, readers and text forms (from `cofferdam-common`, which retires; its card `ScheduleRange` is `ScheduleCardRange` here);
  - `loop/`: `toolDefs`, `toolCallsOf`, `textOf`, `capResult`, `decide` (an unknown or unoffered tool is `block` whatever its mark, drafts included; `offered` is required, no default), `LoopGuard`, `TurnBudget`, the system prompt and `finish`;
  - `codemode/`: `declarationsOf` (the `cofferdam.*` declarations, snapshot `generated/cofferdam.d.ts`), `describeSurface` and `codeToolDef` (`cofferdam_code`), and `executor.ts`, our sandbox wrapper over the host's Worker Loader binding.
- **`packages/cards` (`@cofferdam/cards`).** The React Native views (`CardFrame`, `CardView`, the host seam, one view per card), React and React Native as peers. The host seam (`host.tsx` `CardHostValue`) carries an optional `clock24` since 2026-12-14, and since contract 1.1.0 an optional `favicon` and `now`, with the intents `open_payment`, `decline_payment` and `open_site` (none signs or pays), (the phone's hour cycle), which the run card passes to `@cofferdam/tools`' `agentRunWhen(doc, locale, timeZone?, { clock24?, now? })` ("Mon, Dec 14 · 20:11", the year only for another year; a three-argument call still works). A view helper is not a tool spec: changing one bumps no `CONTRACT_VERSION`. Imported by the app, the console and the connector's MCP Apps bundles, never by the plane. Cards depend on tools, never the reverse (`packages/cards/test/graph.test.ts`).

Never in this repository: the account root a person-scoped tool reads for (the plane's session), `resolveGrant`, executors, anything holding an environment, bindings or secrets. A tool and its card change in one commit.

## Rules

- **A spec is add-only** (0134 rule 7): a tool name is never renamed or reused, inputs gain only optional fields, outputs gain only fields, a breaking change is a new name or a new `card@v`. Any spec change: run `yarn declarations`, bump `CONTRACT_VERSION` and append its hash to `CONTRACT_HISTORY` (the test prints the hash to expect).
- **Every description has its "never" sentence**; no schema field names an address, wallet, street, coordinates, nullifier, passport or KYC status; every object schema is closed.
- **No identity in the sandbox, no state between runs.** `codemode/executor.ts` loads `cofferdam-codemode:<CONTRACT_VERSION>:<sha256 of the code>:<runId>` with `globalOutbound: null` and an empty `env`; the host's session is a closure on the host side. `runId` is required in `CodeRunHost`, unique per run, opaque (`[A-Za-z0-9_-]`, 1 to 64 characters, refused if `findIdentifier` matches it) and only names the loader entry, never entering the sandbox, so a warm isolate never serves a second run (or a second person). The dispatcher takes a call's `maxCalls` slot before awaiting the host, so parallel calls cannot pass the cap. Results, `console.*` lines and the error are scanned whole with `findIdentifier`, then capped, so a cut cannot hide an identifier; cards come from the host's inner results, never from the code.
- **Public and technical only:** descriptions, comments and fixtures explain the pattern, never our deployment. Fixtures are synthetic.
- **SPDX headers** (`// Copyright (c) 2026 Cofferdam Inc.` and `// SPDX-License-Identifier: Apache-2.0`) on every source file; the purity and graph tests check them.
- **Package manager:** yarn 1 only, exact versions. Never `npm install`.

## Checks

```sh
yarn install
yarn test                                # both packages (vitest)
yarn typecheck                           # @cofferdam/tools: sources (no DOM, no node) and tests
```

The cards' views are typechecked by the app, which links them. Standalone, a scratch tsconfig with `jsx: react-jsx` and `paths` for `react` (`cofferdam-app/node_modules/@types/react`), `react-native` (`cofferdam-app/node_modules/react-native/types_generated/index.d.ts`) and `@cofferdam/tools` (`packages/tools/src/index.ts`) checks `packages/cards/src/index.ts`.

Before the founder's first `yarn install`, a hand-made root `node_modules/` of symlinks ran the checks: `typescript`, `vite` and `vitest` from `../cofferdam-common/node_modules`, `temporal-polyfill` and `@types/node` from `../cofferdam-api/node_modules`, and `@cofferdam/tools` → `../..` (the root package). `yarn install` replaces the rest. `@cofferdam/cards` takes `@cofferdam/tools` as a peer (with React and React Native): no install links it, the consumer provides it (the app through Metro and tsconfig `paths`), and yarn 1 warns "unmet peer dependency" here, which is expected (yarn 1.22 resolves a relative `link:` against the lockfile folder, so a `link:../..` would point outside the repository).

## Consumers

The plane (`cofferdam-api`) and the connector (`cofferdam-web/apps/mcp`) take `@cofferdam/tools` as a pinned git dependency, `github:cofferdamxyz/cofferdam-tools#<commit>`, bumped by commit (0134 question 15, ruled 2026-12-14); until this repository is public and pinned they resolve it on the Mac by tsconfig `paths` (and the plane's vitest alias) into `packages/tools/src`. Every host of `runCode` passes its own per-run `runId`. The app links both packages by Metro and `paths`, as it linked `cofferdam-common`; Metro's resolution of the `.ts` imports is checked before it does.

## Git

`git commit -s`, with a `Co-Authored-By: Claude <model> <noreply@anthropic.com>` trailer naming the model that wrote the change. Created locally on 2026-12-14 (`git init -b main`, no commit). Public: the founder creates `cofferdamxyz/cofferdam-tools` and pushes; no agent creates a public repository.
