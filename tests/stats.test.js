import { finished } from './browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { finishedIn, finishedYears, mostPlayed, ratingSpread, recapOf, summarize, topGenres } from '../assets/js/stats.js';

const GAMES = [
    { status: 'Completed', finishedAt: '2025-12-31', hours: 10, rating: 5, genres: 'RPG, RPG, Action' },
    { status: 'Completed', finishedAt: '2026-01-01', hours: 2.5, rating: 4, genres: 'Action' },
    { status: 'Completed', rating: 0, genres: 'N/A' },
    { status: 'Playing', finishedAt: '2026-02-02', genres: 'RPG' },
    { status: 'Wishlist', genres: 'Puzzle' }
];

test('ringkasan hanya merata-rata game yang punya rating dan jam', () => {
    assert.deepEqual(summarize(GAMES), { total: 5, finished: 3, undated: 1, hours: 12.5, timed: 2, rated: 2, rating: 4.5 });
    assert.equal(summarize([]).rating, 0);
});

test('game tamat dikelompokkan menurut tahun dan bulan', () => {
    assert.deepEqual(finishedYears(GAMES), ['2026', '2025']);
    assert.equal(finishedIn(GAMES, '2025').months[11], 1);
    assert.equal(finishedIn(GAMES, '2026').list.length, 1); // yang masih dimainkan tidak ikut
});

test('genre dihitung sekali per game, tanpa wishlist dan N/A', () => {
    assert.deepEqual(topGenres(GAMES), [{ label: 'Action', value: 2 }, { label: 'RPG', value: 2 }]);
});

test('urutan jam main dan sebaran rating', () => {
    assert.deepEqual(mostPlayed(GAMES).map(game => game.hours), [10, 2.5]);
    assert.deepEqual(ratingSpread(GAMES).map(row => row.value), [1, 1, 0, 0, 0]);
});

test('rangkuman tahun diurutkan dari rating, lalu jam main', () => {
    const recap = recapOf([
        finished({ title: 'a', rating: 3, hours: 9 }),
        finished({ title: 'b', rating: 5, hours: 2 }),
        finished({ title: 'c', rating: 5, hours: 8, genres: 'Action' }),
        finished({ title: 'tahun lain', finishedAt: '2025-01-01', rating: 5, hours: 99 })
    ], '2026');
    assert.deepEqual(recap.list.map(game => game.title), ['c', 'b', 'a']);
    assert.equal(recap.hours, 19);
    assert.equal(recap.genre, 'RPG');
    assert.equal(recap.best.title, 'c');
});

test('rangkuman tetap jalan tanpa rating, jam, dan genre', () => {
    const recap = recapOf([finished({ genres: 'N/A' })], '2026');
    assert.deepEqual([recap.hours, recap.genre, recap.best], [0, '', null]);
});
