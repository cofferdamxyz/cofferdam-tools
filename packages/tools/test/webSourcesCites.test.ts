// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';

import { sourceHostsOf, stripCites } from '../src/cards/webSources.ts';

describe('inline citations', () => {
  it('drops every marker and the space before it', () => {
    expect(stripCites('Nvidia pauses chips [[cite:techcrunch.com]]. Next [[cite:news.ycombinator.com]][[cite:a.io]]')).toBe('Nvidia pauses chips. Next');
    expect(stripCites('[[cite:bad host]] stays')).toBe('[[cite:bad host]] stays');
  });

  it('collects the hosts of web_sources cards only, once each', () => {
    const cards = [
      { card: 'web_sources', v: 1, sources: [{ host: 'techcrunch.com', title: 'TC' }] },
      { card: 'schedule', v: 1 },
      { card: 'web_sources', v: 1, sources: [{ host: 'techcrunch.com', title: null }, { host: 'news.ycombinator.com', title: null }] },
    ];
    expect(sourceHostsOf(cards)).toEqual(['techcrunch.com', 'news.ycombinator.com']);
  });
});
