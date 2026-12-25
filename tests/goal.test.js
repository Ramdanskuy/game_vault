import { finished } from './browser.js';
import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { cleanGoals, getGoals, goalProgress, parseGoal, saveGoals, thisYear } from '../assets/js/goal.js';
import { GoalCard } from '../assets/js/components/goalCard.js';

const setDate = (iso) => mock.timers.enable({ apis: ['Date'], now: new Date(iso) });
afterEach(() => { mock.timers.reset(); localStorage.clear(); });

/** Pengganti <section> di Beranda; hanya bagian yang ditulis GoalCard.render */
function renderCard(games) {
    const parts = { h2: {}, button: {}, '.goal': {} };
    GoalCard.render({ querySelector: (selector) => parts[selector] }, 'u', games);
    return { heading: parts.h2.textContent, button: parts.button.textContent, body: parts['.goal'].innerHTML };
}

test('progres menghitung sisa, kelebihan, dan persen', () => {
    setDate('2026-10-05T12:00:00+07:00');
    const games = [finished(), finished(), finished({ finishedAt: '2025-05-01' })];
    assert.deepEqual(goalProgress(games, 2026, 4), { done: 2, left: 2, extra: 0, percent: 50, months: 3 });
    assert.deepEqual(goalProgress(games, 2026, 1), { done: 2, left: 0, extra: 1, percent: 100, months: 3 });
});

test('angka target yang tidak sah ditolak', () => {
    for (const value of ['', '0', '-1', '1.5', 'abc', '1000']) assert.equal(parseGoal(value), 0, value);
    assert.equal(parseGoal('12'), 12);
});

test('target dari file cadangan dibersihkan', () => {
    assert.deepEqual(cleanGoals({ 2026: 12, 2027: '9', abc: 3, 2028: 0, 2029: 1.5 }), { 2026: 12 });
    for (const value of [null, undefined, 'x', 5]) assert.deepEqual(cleanGoals(value), {});
});

test('target disimpan terpisah untuk tiap pengguna', () => {
    saveGoals('u', { 2026: 3 });
    assert.deepEqual(getGoals('u'), { 2026: 3 });
    assert.deepEqual(getGoals('lain'), {});
});

test('tahun berganti menurut jam perangkat, bukan UTC', () => {
    setDate('2027-01-01T00:30:00+07:00'); // di UTC masih 31 Desember 2026
    assert.equal(thisYear(), 2027);
});

test('Desember menawarkan target tahun depan, bulan lain tahun ini', () => {
    setDate('2026-12-25T12:00:00+07:00');
    assert.equal(renderCard([]).heading, 'Target 2027');
    mock.timers.reset();
    setDate('2026-11-30T12:00:00+07:00');
    assert.equal(renderCard([]).heading, 'Target 2026');
});

test('target tahun depan mulai dihitung setelah tahun berganti', () => {
    saveGoals('u', { 2027: 12 });
    setDate('2026-12-31T12:00:00+07:00');
    assert.match(renderCard([finished()]).body, /Mulai dihitung 1 Januari 2027/);
    mock.timers.reset();
    setDate('2027-01-02T12:00:00+07:00');
    const card = renderCard([finished(), finished({ finishedAt: '2027-01-01' })]);
    assert.equal(card.heading, 'Target 2027');
    assert.match(card.body, /<strong>1<\/strong> dari 12 game tamat/);
    assert.match(card.body, /11 game lagi, masih ada 12 bulan/);
});
