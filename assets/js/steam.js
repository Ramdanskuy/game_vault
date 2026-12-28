/* assets/js/steam.js — impor game dari Steam: ambil daftarnya, cocokkan dengan RAWG, lalu siapkan untuk rak */
import { Api } from './api.js';
import { newGamesOnly } from './backup.js';
import { MAX_HOURS } from './playlog.js';
import { fromRawg } from './releases.js';

export const MAX_IMPORT = 200; // tiap game memakai satu permintaan RAWG
const PARALLEL = 4;
const MAX_CHECKS = 3;

/** message sudah siap ditampilkan ke pengguna */
export class SteamError extends Error {}

/** Nama profil atau SteamID dari tautan maupun ketikan. Kosong bila tidak dikenal. */
export function parseProfile(text) {
    const name = /steamcommunity\.com\/(?:id|profiles)\/([^/?#\s]+)/i.exec(text)?.[1] ?? text.trim();
    return /^[\w-]{2,32}$/.test(name) ? name : '';
}

/** Seluruh game di satu profil, yang paling lama dimainkan lebih dulu */
export async function fetchLibrary(user) {
    if (!navigator.onLine) throw new SteamError('Kamu sedang offline. Impor dari Steam butuh internet.');
    let response;
    let data;
    try {
        response = await fetch(`api/steam?${new URLSearchParams({ user })}`);
        data = await response.json();
    } catch (error) {
        // Server lokal menjawab 404 berisi HTML karena perantaranya hanya ada di Vercel
        throw new SteamError(response?.status === 404 ? 'Impor Steam hanya tersedia di situs online.' : 'Steam sedang tidak bisa dihubungi. Coba lagi sebentar lagi.', { cause: error });
    }
    if (!response.ok) throw new SteamError(data.error);
    return data.games.map(({ appId, name, minutes, recentMinutes }) => ({
        appId,
        name,
        hours: Math.min(MAX_HOURS, Math.round(minutes / 6) / 10),
        // Steam tidak tahu game mana yang tamat, jadi ini hanya tebakan awal yang bisa diganti pengguna
        status: recentMinutes ? 'Playing' : minutes ? 'Dropped' : 'Wishlist'
    })).sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name));
}

const YEAR = /\s*\(\d{4}\)$/;
const EDITION = /[\s:–—-]*\b(?:(?:game of the year|goty|definitive|complete|enhanced|special|deluxe|ultimate|gold|standard|anniversary|legacy|director's cut) edition|game of the year|goty|enhanced|legacy)$/;
const ROMAN = { ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9 };

const plain = (title) => title.toLowerCase().replace(/[™®©]/g, '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/&/g, ' and ').replace(/’/g, "'").trim();
const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, '');

/** Judul tanpa tanda baca dan merek dagang, dari yang paling ketat: apa adanya, tanpa tahun, lalu tanpa nama edisi dan angka Romawi */
const exactKey = (title) => letters(plain(title));
const titleKey = (title) => letters(plain(title).replace(YEAR, ''));
const looseKey = (title) => letters(plain(title).replace(YEAR, '').replace(EDITION, '').replace(/\b[ivx]+\b/g, word => ROMAN[word] ?? word));

/** Game RAWG yang judulnya sama: yang persis lebih dulu, lalu yang paling banyak dikoleksi */
export function sameTitle(name, results) {
    for (const key of [titleKey, looseKey]) {
        const wanted = key(name);
        const isExact = (game) => exactKey(game.name) === exactKey(name);
        const same = results.filter(game => wanted && key(game.name) === wanted);
        if (same.length) return same.sort((a, b) => isExact(b) - isExact(a) || (b.added || 0) - (a.added || 0));
    }
    return [];
}

/** "DOOM" bisa versi 1993 atau 2016. Bila judulnya kembar, nomor aplikasi di tautan toko Steam yang menentukan. */
async function findGame({ appId, name }, { searchSteamGames, getStoreUrls }) {
    const same = sameTitle(name, await searchSteamGames(name));
    if (same.length < 2) return same[0];
    for (const game of same.slice(0, MAX_CHECKS)) {
        const urls = await getStoreUrls(game.id);
        if (urls.some(url => new RegExp(`steampowered\\.com/app/${appId}(?!\\d)`).test(url))) return game;
    }
    return same[0];
}

/** Pisahkan game yang belum ada di rak dari game yang jam mainnya di Steam sudah bertambah */
export function compareShelf(library, shelf) {
    const byId = new Map(shelf.filter(game => game.steamId).map(game => [game.steamId, game]));
    const exact = new Map(shelf.map(game => [exactKey(game.title), game]));
    const byTitle = new Map(shelf.map(game => [titleKey(game.title), game]));
    // Judul yang hanya beda tahun, misalnya dua versi Resident Evil 4, harus sama persis
    const seen = Map.groupBy(library, game => titleKey(game.name));
    const ownedGame = ({ appId, name }) => byId.get(appId) ?? exact.get(exactKey(name)) ?? (seen.get(titleKey(name)).length === 1 ? byTitle.get(titleKey(name)) : undefined);

    const fresh = library.filter(game => !ownedGame(game));
    const updates = library.flatMap((item) => {
        const game = ownedGame(item);
        return game && game.status !== 'Wishlist' && item.hours > (game.hours || 0) ? [{ id: game.id, hours: item.hours }] : [];
    });
    return { fresh, updates };
}

/**
 * Cari setiap game di RAWG. onProgress(selesai) dipanggil tiap satu game selesai; isStopped() menghentikan sisanya.
 * notFound = tidak ada di RAWG, failed = RAWG tidak menjawab dan layak dicoba lagi.
 */
export async function matchGames(games, { onProgress = () => {}, isStopped = () => false, api = Api } = {}) {
    const found = [];
    const notFound = [];
    const failed = [];
    let next = 0;
    let done = 0;
    const work = async () => {
        while (next < games.length && !isStopped()) {
            const index = next++;
            const { appId, name, hours, status } = games[index];
            try {
                const match = await findGame(games[index], api);
                if (match) found[index] = { ...fromRawg(match), steamId: appId, status, hours: status === 'Wishlist' ? 0 : hours, rating: 0, favorite: false, notes: '' };
                else notFound.push(name);
            } catch (error) {
                console.error(error);
                failed.push(name);
            }
            onProgress(++done);
        }
    };
    await Promise.all(Array.from({ length: PARALLEL }, work));
    return { found: found.filter(Boolean), notFound, failed };
}

/**
 * Rak yang sudah ditambah game baru dan jam main terbaru. Status, rating, dan catatan game lama tidak disentuh.
 * Game yang ternyata sudah ada dengan judul lain ditandai nomor Steam-nya, supaya dikenali pada impor berikutnya.
 */
export function mergeShelf(collections, userId, found, updates) {
    const added = newGamesOnly(found, collections.filter(game => game.userId === userId));
    const hours = new Map(updates.map(update => [update.id, update.hours]));
    const byRawg = new Map(found.map(game => [game.rawgId, game]));
    const refresh = (game) => {
        const steam = game.userId === userId ? byRawg.get(game.rawgId) : undefined;
        const latest = Math.max(game.hours || 0, hours.get(game.id) || 0, (game.status !== 'Wishlist' && steam?.hours) || 0);
        if (!steam && latest === (game.hours || 0)) return game;
        return { ...game, ...(steam && { steamId: steam.steamId }), hours: latest };
    };
    const now = Date.now();
    return {
        added: added.length,
        collections: [
            ...collections.map(refresh),
            // Yang paling lama dimainkan tampil paling depan di urutan "Terbaru ditambahkan"
            ...added.map((game, index) => ({ id: `game-${now}-${index}`, userId, ...game, dateAdded: new Date(now - index).toISOString() }))
        ]
    };
}
