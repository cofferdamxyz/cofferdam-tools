// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The flags a host reads before it offers what contract 1.1.0 adds (workspace decision 0136 C8). Both default to
 * `"off"`, and anything but the exact string `"on"` is off, so a missing or misspelt value keeps the surface as it was:
 *
 *  - `COMPUTER_USE`: off, the `browse` scope is never granted and `browse` is never offered (`browseAllowed`);
 *  - `X402_PAYMENTS`: off, no payment ask is recorded and no payment card is shown.
 *
 * The host reads the value from its own configuration and passes it in; this package never reads a runtime's
 * configuration itself.
 */

export const COMPUTER_USE_FLAG = 'COMPUTER_USE';
export const X402_PAYMENTS_FLAG = 'X402_PAYMENTS';

/** The value every flag ships with. */
export const FLAG_OFF = 'off';

/** Whether a flag's value turns it on: only the exact string `"on"`. */
export function flagOn(value: unknown): boolean {
  return value === 'on';
}
