import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addMonths, forecast } from '../src/lib/contemplation';

const history = [{ bidPct: 20, months: 12 }, { bidPct: 30, months: 10 }, { bidPct: 40, months: 8 }, { bidPct: 50, months: 6 }];
const now = new Date('2026-01-15T12:00:00');

describe('previsão de contemplação', () => {
  it('prevê lance e data a partir do histórico', () => {
    const result = forecast(80_000_00, 1_100_00, history, now)!;
    assert.equal(result.basis, 'history');
    const typical = result.scenarios.find(s => s.highlight)!;
    assert.equal(typical.bidPct, 35); // mediana de 20,30,40,50
    assert.equal(typical.bidCents, 28_000_00);
    assert.equal(typical.months, 7); // mediana de 8 e 6, entre os com lance >= 35
    assert.equal(typical.date, '2026-08-15');
    assert.equal(typical.outlayCents, 7 * 1_100_00 + 28_000_00);
  });
  it('lance maior contempla mais cedo', () => {
    const [low, , safe] = forecast(80_000_00, null, history, now)!.scenarios;
    assert.ok(safe.bidCents > low.bidCents);
    assert.ok(safe.months! <= low.months!);
    assert.equal(safe.outlayCents, null);
  });
  it('sem histórico suficiente mostra só faixas de referência, sem data', () => {
    const result = forecast(80_000_00, 1_100_00, history.slice(0, 2), now)!;
    assert.equal(result.basis, 'reference');
    assert.ok(result.scenarios.every(s => s.date === null && s.months === null));
    assert.equal(result.scenarios[0].bidCents, 16_000_00);
  });
  it('sem carta não há previsão; datas somam meses', () => {
    assert.equal(forecast(0, null, history, now), null);
    assert.equal(addMonths(now, 12), '2027-01-15');
  });
});
