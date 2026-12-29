/* assets/js/recommend.js — rekomendasi AI: kirim ringkasan rak, lalu cocokkan jawabannya dengan RAWG.
   AI bisa mengarang judul, jadi hanya game yang benar-benar ada di RAWG dan belum ada di rak yang ditampilkan. */
import { Api } from './api.js';
import { getSession, getToken } from './cloud.js';
import { sameTitle } from './steam.js';

const MAX_GAMES = 150; // sama dengan api/recommend.js
const MAX_SKIP = 60;
const YEAR_GAP = 2; // tahun rilis di RAWG bisa bergeser karena versi konsol, PC, atau wilayah lain
const KEY = 'gamevault_saran:';

/** message sudah siap ditampilkan ke pengguna */
export class RecommendError extends Error {}

/** Hanya akun yang diatur di Vercel; server tetap memeriksanya lagi */
export async function canRecommend(userId) {
    const { AI_USER_ID } = await import('./config.js').catch(() => ({}));
    return Boolean(AI_USER_ID) && userId === AI_USER_ID && getSession()?.uid === userId;
}

/** Yang paling menunjukkan selera lebih dulu. Catatan pribadi tidak ikut dikirim. */
export const tasteOf = (games) => [...games]
    .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.hours || 0) - (a.hours || 0))
    .slice(0, MAX_GAMES)
    .map(({ title, genres, status, rating, hours }) => ({ title, genres, status, rating: rating || 0, hours: hours || 0 }));

/** Saran terakhir di tab ini: { picks: [{ game, reason }], seen: [judul] } atau null */
export const lastPicks = (userId) => JSON.parse(sessionStorage.getItem(KEY + userId));

async function ask(games, skip) {
    if (!navigator.onLine) throw new RecommendError('Kamu sedang offline. Rekomendasi butuh internet.');
    const token = await getToken().catch((error) => { throw new RecommendError(error.message, { cause: error }); });
    let response;
    let data;
    try {
        response = await fetch('api/recommend', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
            body: JSON.stringify({ games: tasteOf(games), skip })
        });
        data = await response.json();
    } catch (error) {
        throw new RecommendError('AI sedang tidak bisa dihubungi. Coba lagi sebentar lagi.', { cause: error });
    }
    if (!response.ok) throw new RecommendError(data.error);
    return data.picks;
}

/** AI kadang salah eja: "Judgement" (2015) bukan "Judgment" (2018) yang dimaksud. Tahunnya harus ikut cocok. */
const isSameYear = (game, year) => !year || Math.abs(parseInt(game.released, 10) - year) <= YEAR_GAP;

/** Buang judul karangan, yang sudah ada di rak, dan yang dobel */
export async function matchPicks(picks, games, searchGames = Api.searchGames) {
    const found = await Promise.allSettled(picks.map(async ({ title, year }) => {
        const { results } = await searchGames(title, 1, 10);
        return sameTitle(title, results.filter(game => isSameYear(game, year)))[0];
    }));
    if (picks.length && found.every(({ status }) => status === 'rejected')) {
        throw new RecommendError('RAWG sedang tidak bisa dihubungi. Coba lagi sebentar lagi.', { cause: found[0].reason });
    }
    const taken = new Set(games.map(game => game.rawgId));
    return found.flatMap(({ value: game }, index) => {
        if (!game || taken.has(game.id) || sameTitle(game.name, games.map(({ title }) => ({ name: title }))).length) return [];
        taken.add(game.id);
        return [{ game, reason: picks[index].reason }];
    });
}

/** Minta saran baru. Yang sudah pernah disarankan di tab ini tidak diulang. */
export async function recommend(userId, games) {
    const skip = lastPicks(userId)?.seen || [];
    const answer = await ask(games, skip);
    const picks = await matchPicks(answer, games);
    if (!picks.length) throw new RecommendError('Belum ada saran yang cocok. Coba lagi.');
    const result = { picks, seen: [...skip, ...answer.map(pick => pick.title)].slice(-MAX_SKIP) };
    try {
        sessionStorage.setItem(KEY + userId, JSON.stringify(result));
    } catch (error) { /* kuota penuh: saran tetap tampil, hanya tidak diingat */ }
    return result;
}
