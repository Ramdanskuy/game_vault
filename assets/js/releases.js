/* assets/js/releases.js — tanggal rilis: jadwal di wishlist dan daftar game yang akan rilis */
import { Api } from './api.js';
import { today } from './playlog.js';
import { Storage } from './storage.js';
import { formatDate, yearOf } from './ui.js';

const DAY = 24 * 60 * 60 * 1000;
const RECENT = 30;      // sampai berapa hari sebuah game masih disebut baru rilis
const MAX_CHECKS = 10;  // per kunjungan, supaya kuota RAWG tidak cepat habis
const CHECKED = 'gamevault_rilis_dicek';

/** Tanggal rilis dari data RAWG. Game "tba" kadang punya tanggal palsu di akhir tahun, jadi dianggap belum ada. */
export const releaseOf = ({ released, tba }) => (tba ? '' : released || '');

/** Berapa hari lagi rilis: negatif bila sudah lewat, null bila tanggalnya belum ada */
export function daysUntil(date) {
    const days = (Date.parse(date) - Date.parse(today())) / DAY;
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isInteger(days) ? days : null;
}

/** Tanpa tanggal berarti belum rilis, sama seperti label di halaman Tambah */
export function isReleased(game) {
    const days = daysUntil(game.releaseDate);
    return days !== null && days <= 0;
}

/** list = { game, days }: yang baru rilis dulu, lalu yang paling dekat. undated = game yang belum punya tanggal. */
export function releaseSchedule(games) {
    const wishlist = games.filter(game => game.status === 'Wishlist')
        .map(game => ({ game, days: daysUntil(game.releaseDate) }));
    const dated = wishlist.filter(({ days }) => days !== null);
    return {
        list: [
            ...dated.filter(({ days }) => days <= 0 && days >= -RECENT).sort((a, b) => b.days - a.days),
            ...dated.filter(({ days }) => days > 0).sort((a, b) => a.days - b.days)
        ],
        undated: wishlist.filter(({ days }) => days === null).map(({ game }) => game)
    };
}

/** Label rilis untuk game dari RAWG: tanggal lengkap bila belum rilis, selain itu cukup tahunnya */
export function releaseLabel(game) {
    const date = releaseOf(game);
    const days = daysUntil(date);
    if (days === 0) return countdownText(0);
    return days > 0 ? formatDate(date) : yearOf(date) || 'Belum rilis';
}

/** Isi game di rak yang berasal dari RAWG */
export const fromRawg = (game) => ({
    rawgId: game.id,
    title: game.name,
    coverImage: game.background_image || '',
    genres: (game.genres || []).map(genre => genre.name).join(', '),
    platforms: (game.platforms || []).map(item => item.platform.name).join(', '),
    releaseDate: releaseOf(game)
});

/** Game yang paling ditunggu dalam setahun ke depan, dari yang terdekat. Yang belum pasti tanggalnya di akhir. */
export async function upcomingGames(getGames = Api.getMostAwaited) {
    const from = today();
    const to = new Date(Date.parse(from) + 365 * DAY).toISOString().slice(0, 10);
    const { results } = await getGames(from, to);
    const order = (game) => releaseOf(game) || '9999';
    return results.sort((a, b) => order(a).localeCompare(order(b)));
}

export function countdownText(days) {
    if (days === 0) return 'Rilis hari ini';
    if (days === 1) return 'Rilis besok';
    return days > 0 ? `${days} hari lagi` : `Rilis ${-days} hari lalu`;
}

/**
 * Tanggal rilis sering berubah, jadi tiap game diperiksa ulang ke RAWG sekali sehari.
 * Mengembalikan true bila ada tanggal yang berubah.
 */
export async function refreshReleases(userId, getDetails = Api.getGameDetails) {
    if (!navigator.onLine) return false;
    const saved = JSON.parse(localStorage.getItem(CHECKED));
    const checked = saved?.date === today() ? saved.ids : [];
    const { list, undated } = releaseSchedule(Storage.getUserCollection(userId));
    const queue = [...list.map(({ game }) => game), ...undated]
        .filter(game => game.rawgId && !checked.includes(game.rawgId)).slice(0, MAX_CHECKS);

    let isChanged = false;
    await Promise.all(queue.map(async (game) => {
        try {
            const releaseDate = releaseOf(await getDetails(game.rawgId));
            checked.push(game.rawgId);
            if (releaseDate === (game.releaseDate || '')) return;
            Storage.updateGameInCollection(game.id, { releaseDate });
            isChanged = true;
        } catch (error) {
            console.error(error); // dicoba lagi pada kunjungan berikutnya
        }
    }));
    localStorage.setItem(CHECKED, JSON.stringify({ date: today(), ids: checked }));
    return isChanged;
}
