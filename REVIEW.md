# REVIEW.md — cofferdam-tools

Read with `AGENTS.md` and workspace decision 0134. Here failure means **a tool, card or sandbox that shows what it
must not, acts where it must not, or lets a consumer drift from the plane**.

## What failure looks like

- **An address, hash, counterparty, nullifier or other identifier** in a schema, a text form, a card, a declaration
  or a fixture, or a change that weakens `findIdentifier` or the tests that hold it.
- **The account root or an owner field** anywhere in the package (`ToolOwner`, `owner:`, `root:`), or identity,
  an environment or a binding reaching the Code Mode sandbox.
- **An impure import** in `packages/tools`: React, `node:*`, `cloudflare:*`, a package, or the cards.
- **A `write` mark,** or a draft that does more than propose.
- **A breaking spec change** under the same name or card version, or a spec change without a new
  `CONTRACT_VERSION` and its hash in `CONTRACT_HISTORY`, or a stale `generated/cofferdam.d.ts`.
- **A card that signs or moves value** instead of emitting an intent; an import from an app.
- **Public-repository hygiene:** a description, comment or fixture that names our deployment (hosts, costs, sizes,
  regions, incidents) rather than the pattern.

## How to report

As in `cofferdam-api/REVIEW.md`:
- every finding names a file and line and quotes the text;
- **Important**, **Nit** (at most three) or **Pre-existing**;
- the summary starts with the count;
- name the risk tier.
