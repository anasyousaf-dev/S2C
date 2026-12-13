import test from 'node:test';
import assert from 'node:assert/strict';
import { balances } from '../apps/mobile/src/balances';
import { light, dark } from '../apps/mobile/src/theme';

test('COD excludes uncollected jobs and separates failed settlement from outstanding rider cash', () => {
  const jobs = [
    'Collected',
    'Deposit pending',
    'Reconciled',
    'Settled',
    'Failed',
  ].map((cash, i) => ({
    cash,
    cod: 100 * (i + 1),
    status: 'Delivered' as const,
  }));
  const { due, pending, paid, total } = balances([
    ...jobs,
    { cash: 'Collected', cod: 900000, status: 'Out for delivery' },
  ]);
  assert.equal(due, 300);
  assert.equal(pending, 600);
  assert.equal(paid, 400);
  assert.equal(total('Failed'), 500);
  assert.equal(balances([]).pending, 0);
});
function luminance(hex: string) {
  return [1, 3, 5].reduce((v, start, i) => {
    const n = parseInt(hex.slice(start, start + 2), 16) / 255;
    return (
      v +
      [0.2126, 0.7152, 0.0722][i] *
        (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    );
  }, 0);
}
test('mobile text contrast for surfaces, buttons, hero and field hints', () => {
  for (const c of [light, dark]) {
    for (const [fg, bg] of [
      [c.onAccent, c.accent],
      [c.onAccent, c.pressed],
      [c.white, c.navy],
      [c.mint, c.navy],
      [c.accent, c.tint],
      ...[
        c.text,
        c.muted,
        c.error,
        c.success,
        c.warning,
        c.info,
        c.accent,
      ].flatMap((fg) => [c.bg, c.surface].map((bg) => [fg, bg])),
    ]) {
      const a = luminance(fg),
        b = luminance(bg);
      assert.ok(
        (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5,
        fg + ' on ' + bg,
      );
    }
  }
});
