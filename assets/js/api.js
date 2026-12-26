/* assets/js/api.js — satu-satunya pintu ke RAWG API */

const BASE_URL = 'https://api.rawg.io/api';

/** Kunci RAWG belum diisi. Kunci yang salah terbaca sebagai gangguan jaringan karena RAWG menolaknya tanpa header CORS. */
export class ApiKeyError extends Error {}

export class OfflineError extends Error {}

/** Diimpor saat dibutuhkan, supaya halaman lain tetap jalan bila config.js belum dibuat */
async function getApiKey() {
    const config = await import('./config.js').catch(() => ({}));
    if (!config.RAWG_API_KEY) throw new ApiKeyError('Kunci RAWG belum diisi di assets/js/config.js');
    return config.RAWG_API_KEY;
}

/** RAWG sering butuh beberapa detik, jadi jawabannya diingat selama tab terbuka */
async function request(path, params = {}) {
    const cacheKey = `rawg:${path}?${new URLSearchParams(params)}`;
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) return JSON.parse(cached);

    if (!navigator.onLine) throw new OfflineError('Perangkat sedang offline');
    const query = new URLSearchParams({ key: await getApiKey(), ...params });
    const response = await fetch(`${BASE_URL}${path}?${query}`);
    if (!response.ok) throw new Error(`RAWG ${response.status}: ${path}`);
    const data = await response.json();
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
    }
};
