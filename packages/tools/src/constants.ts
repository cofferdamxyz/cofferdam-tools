// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

/**
 * The Work constants a tool's schema or text names (workspace decision 0134 rule 2), out of the plane's
 * `services/work/*` so a spec reads them without the services: the least a job may pay, the coarse area's code and a
 * calendar day. The plane's services read the same values from here.
 */

/** The least a job may pay, in whole US dollars (USDC). */
export const MIN_BUDGET_USD = 50;

/** A coarse area: a country code, or a country and its state or province, in lower case (`us`, `us-tx`, `br-sp`). */
export const REGION = /^[a-z]{2}(-[a-z0-9]{1,3})?$/;

/** A calendar day, `YYYY-MM-DD`, month 01 to 12 and day 01 to 31. */
export const ISO_DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
