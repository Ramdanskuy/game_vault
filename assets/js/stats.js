/* assets/js/stats.js — hitungan untuk halaman Statistik, tanpa urusan tampilan */
import { listOf } from './ui.js';

const isFinished = (game) => game.status === 'Completed';

export function summarize(games) {
    const rated = games.filter(game => game.rating > 0);
    const timed = games.filter(game => game.hours > 0);
    const sum = (list, key) => list.reduce((total, game) => total + game[key], 0);
    return {
        total: games.length,
        finished: games.filter(isFinished).length,
        undated: games.filter(game => isFinished(game) && !game.finishedAt).length,
        hours: sum(timed, 'hours'),
        timed: timed.length,
        rated: rated.length,
        rating: rated.length ? sum(rated, 'rating') / rated.length : 0
    };
}

/** Tahun yang punya game tamat, terbaru dulu */
export const finishedYears = (games) => [...new Set(games
    .filter(game => isFinished(game) && game.finishedAt)
    .map(game => game.finishedAt.slice(0, 4)))].sort().reverse();

/** Game tamat pada satu tahun, urut tanggal, beserta jumlahnya untuk 12 bulan */
export function finishedIn(games, year) {
    const list = games
        .filter(game => isFinished(game) && game.finishedAt?.startsWith(year))
        .sort((a, b) => a.finishedAt.localeCompare(b.finishedAt));
    const months = Array(12).fill(0);
    list.forEach(game => { months[Number(game.finishedAt.slice(5, 7)) - 1] += 1; });
    return { list, months };
}

/**
 * Isi gambar rangkuman satu tahun, dihitung dari game yang tamat pada tahun itu.
 * Urutannya dari rating tertinggi, lalu jam main terbanyak.
 */
export function recapOf(games, year) {
    const list = finishedIn(games, year).list
        .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.hours || 0) - (a.hours || 0));
    return {
        list,
        hours: summarize(list).hours,
        genre: topGenres(list, 1)[0]?.label || '',
        best: list[0]?.rating > 0 ? list[0] : null
    };
}

/** Genre dari game yang sudah dimainkan; wishlist belum dihitung */
export function topGenres(games, limit = 6) {
    const counts = new Map();
    games.filter(game => game.status !== 'Wishlist')
        .flatMap(game => [...new Set(listOf(game.genres))])
        .forEach(genre => counts.set(genre, (counts.get(genre) || 0) + 1));
    return [...counts].map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)).slice(0, limit);
}

export const ratingSpread = (games) => [5, 4, 3, 2, 1]
    .map(rating => ({ rating, value: games.filter(game => game.rating === rating).length }));

export const mostPlayed = (games, limit = 5) => games
    .filter(game => game.hours > 0).sort((a, b) => b.hours - a.hours).slice(0, limit);
