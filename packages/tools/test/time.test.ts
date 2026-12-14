// Copyright (c) 2026 Cofferdam Inc.
// SPDX-License-Identifier: Apache-2.0

// Node has no Temporal yet; Workers has it under the `temporal` flag.
import 'temporal-polyfill/global';

import { describe, expect, it } from 'vitest';

import { localOf, localStamp, periodWindow, rangeWindow, zoneOr } from '../src/time.ts';

// Wednesday 2026-03-04 02:30 UTC is Tuesday 23:30 in São Paulo (UTC−3).
const NOW = Date.UTC(2026, 2, 4, 2, 30);

describe('local time', () => {
  it('reads a zone, else UTC', () => {
    expect([zoneOr('America/Sao_Paulo'), zoneOr('Nowhere/Land'), zoneOr(null)]).toEqual(['America/Sao_Paulo', 'UTC', 'UTC']);
  });

  it('turns an instant into the person\'s day and time', () => {
    expect(localOf(NOW, 'America/Sao_Paulo')).toEqual({ day: '2026-03-03', time: '23:30', weekday: 'Tuesday' });
    expect(localStamp(NOW, 'UTC')).toBe('2026-03-04 02:30');
  });

  it('places periods and ranges in the person\'s zone, weeks Monday to Sunday', () => {
    const week = periodWindow('week', NOW, 'America/Sao_Paulo');
    expect([week.fromDay, week.toDay]).toEqual(['2026-03-02', '2026-03-08']);
    expect(week.from).toBe(Date.UTC(2026, 2, 2, 3));
    expect(periodWindow('last_month', NOW, 'UTC')).toMatchObject({ fromDay: '2026-02-01', toDay: '2026-02-28' });
    expect(rangeWindow('tomorrow', NOW, 'America/Sao_Paulo')).toMatchObject({ fromDay: '2026-03-04', toDay: '2026-03-04' });
    expect(rangeWindow('next', NOW, 'UTC')).toMatchObject({ fromDay: '2026-03-04', toDay: '2026-04-02' });
  });
});
