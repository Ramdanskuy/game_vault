/* assets/js/backup.js — ekspor dan impor koleksi sebagai file JSON */
import { STATUSES } from './status.js';
import { MAX_HOURS, today } from './playlog.js';
import { cleanGoals } from './goal.js';
import { joinTags } from './tags.js';

const APP = 'GameVault';
const VERSION = 1;
const FIELDS = ['rawgId', 'steamId', 'title', 'coverImage', 'genres', 'platforms', 'releaseDate',
    'status', 'startedAt', 'finishedAt', 'hours', 'rating', 'favorite', 'tags', 'notes', 'dateAdded'];

/** Isi file cadangan. Data akun dan kata sandi sengaja tidak ikut. */
export function createBackup(games, goals = {}) {
    return JSON.stringify({
        app: APP,
        version: VERSION,
        exportedAt: new Date().toISOString(),
        goals,
        games: games.map(game => Object.fromEntries(FIELDS.map(field => [field, game[field]])))
    }, null, 2);
}

/**
 * Baca file cadangan. Isinya bisa saja sudah diubah orang, jadi setiap game diperiksa
 * dan dirapikan dulu. Melempar error bila file itu bukan cadangan GameVault.
 */
export function readBackup(text) {
    const data = JSON.parse(text);
    if (data?.app !== APP || !Array.isArray(data.games)) throw new Error('Bukan file cadangan GameVault');
    if (data.version > VERSION) throw new Error('File cadangan dari versi yang lebih baru');

    const games = data.games.map(cleanGame).filter(Boolean);
    return { games, goals: cleanGoals(data.goals), invalid: data.games.length - games.length };
}

/** Pilih game yang belum ada di rak, supaya data yang sudah ada tidak tertimpa atau dobel */
export function newGamesOnly(games, owned) {
    const seen = new Set(owned.map(game => game.rawgId));
    return games.filter(game => !seen.has(game.rawgId) && seen.add(game.rawgId));
}

function cleanGame(raw) {
    const text = (value) => (typeof value === 'string' ? value.trim() : '');
    const day = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
        && value >= '1970-01-01' && value <= today() ? value : '');
    const title = text(raw?.title);
    if (!title || !Number.isInteger(raw.rawgId) || raw.rawgId <= 0) return null;

    const added = new Date(text(raw.dateAdded));
    return {
        rawgId: raw.rawgId,
        ...(Number.isInteger(raw.steamId) && raw.steamId > 0 && { steamId: raw.steamId }),
        title,
        coverImage: /^https:\/\//.test(raw.coverImage) ? raw.coverImage : '',
        genres: text(raw.genres),
        platforms: text(raw.platforms),
        releaseDate: text(raw.releaseDate),
        status: STATUSES.some(status => status.value === raw.status) ? raw.status : 'Wishlist',
        startedAt: day(raw.startedAt),
        finishedAt: day(raw.finishedAt),
        hours: raw.hours > 0 && raw.hours <= MAX_HOURS ? Math.round(raw.hours * 10) / 10 : 0,
        rating: [1, 2, 3, 4, 5].includes(raw.rating) ? raw.rating : 0,
        favorite: raw.favorite === true,
        tags: joinTags([text(raw.tags)]),
        notes: text(raw.notes),
        dateAdded: (Number.isNaN(added.getTime()) ? new Date() : added).toISOString()
    };
}
