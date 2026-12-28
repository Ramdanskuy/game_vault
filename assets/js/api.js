/* assets/js/api.js — satu-satunya pintu ke RAWG API.
   Situs yang online memakai perantara di api/rawg.js, jadi kuncinya tidak sampai ke browser.
   Di komputer sendiri perantara itu tidak ada, jadi RAWG dihubungi langsung dengan kunci dari config.js. */

const PROXY_URL = 'api/rawg';
const RAWG_URL = 'https://api.rawg.io/api';

/** Tidak ada perantara dan kunci RAWG di config.js belum diisi */
export class ApiKeyError extends Error {}

export class OfflineError extends Error {}

let config = null;

/** Dipakai tes, supaya tidak bergantung pada config.js */
export function setConfig(value) {
    config = value;
}

/** config.js diimpor saat dibutuhkan, supaya halaman lain tetap jalan bila file itu belum dibuat */
async function fetchRawg(path, params) {
    config ??= await import('./config.js').catch(() => ({}));
    if (config.RAWG_API_KEY) return fetch(`${RAWG_URL}${path}?${new URLSearchParams({ key: config.RAWG_API_KEY, ...params })}`);

    const response = await fetch(`${PROXY_URL}?${new URLSearchParams({ path, ...params })}`);
    // Perantara selalu menjawab JSON; 404 berisi HTML berarti perantaranya memang tidak ada
    if (response.status === 404 && !response.headers.get('Content-Type')?.includes('json')) {
        throw new ApiKeyError('Kunci RAWG belum diisi di assets/js/config.js');
    }
    return response;
}

/** RAWG sering butuh beberapa detik, jadi jawabannya diingat selama tab terbuka */
async function request(path, params = {}, { remember = true } = {}) {
    const cacheKey = `rawg:${path}?${new URLSearchParams(params)}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);

    if (!navigator.onLine) throw new OfflineError('Perangkat sedang offline');
    const response = await fetchRawg(path, params);
    if (!response.ok) throw new Error(`RAWG ${response.status}: ${path}`);
    const data = await response.json();
    if (!remember) return data;
    try {
        sessionStorage.setItem(cacheKey, JSON.stringify(data));
    } catch (error) { /* kuota penuh: lanjut tanpa cache */ }
    return data;
}

async function listGames(params) {
    const data = await request('/games', params);
    return { results: data.results || [], count: data.count || 0 };
}

const isoDate = (date) => date.toISOString().split('T')[0];

export const Api = {
    searchGames(query, page = 1, pageSize = 20) {
        return listGames({ search: query, page_size: pageSize, page });
    },

    getGameDetails(gameId) {
        return request(`/games/${gameId}`);
    },

    async getScreenshots(gameId) {
        const data = await request(`/games/${gameId}/screenshots`);
        return (data.results || []).map(shot => shot.image);
    },

    /** Rating tertinggi dengan skor Metacritic 80+ */
    getPopularGames(pageSize = 20, page = 1) {
        return listGames({ ordering: '-rating', metacritic: '80,100', page_size: pageSize, page });
    },

    /** Rilis setahun terakhir yang paling banyak dikoleksi */
    getTrendingGames(pageSize = 20, page = 1) {
        const now = new Date();
        const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
        return listGames({ dates: `${isoDate(yearAgo)},${isoDate(now)}`, ordering: '-added', page_size: pageSize, page });
    },

    /** Paling banyak ditunggu di antara dua tanggal. RAWG memberi paling banyak 40 sekali minta. */
    getMostAwaited(from, to) {
        return listGames({ dates: `${from},${to}`, ordering: '-added', page_size: 40 });
    },

    /** Paling banyak dikoleksi sepanjang masa, dipakai untuk rak di halaman masuk */
    getMostCollected(pageSize = 12) {
        return listGames({ ordering: '-added', page_size: pageSize });
    },

    /** Hanya game yang dijual di Steam. Tidak diingat, supaya ratusan jawaban saat impor tidak memenuhi penyimpanan. */
    async searchSteamGames(name) {
        const data = await request('/games', { search: name.slice(0, 100), stores: '1', page_size: 10 }, { remember: false });
        return data.results || [];
    },

    /** Alamat halaman toko tiap game, dipakai untuk membedakan judul yang sama */
    async getStoreUrls(gameId) {
        const data = await request(`/games/${gameId}/stores`, {}, { remember: false });
        return (data.results || []).map(store => store.url || '');
    }
};
