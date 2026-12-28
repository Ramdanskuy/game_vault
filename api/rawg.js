/* api/rawg.js — perantara RAWG yang jalan di server Vercel, supaya kunci RAWG tidak pernah sampai ke browser.
   Contoh: /api/rawg?path=/games&search=hades

   Hanya permintaan yang memang dipakai aplikasi yang diteruskan (lihat assets/js/api.js), supaya
   alamat ini tidak bisa dipakai orang untuk hal lain. Jawabannya disimpan di CDN Vercel. */

const BASE_URL = 'https://api.rawg.io/api';
const TIMEOUT = 20000;

const PATH = /^\/games(\/\d{1,9}(\/screenshots)?)?$/;
const PARAMS = {
    search: /^.{1,100}$/,
    page: /^\d{1,4}$/,
    page_size: /^([1-9]|[1-3]\d|40)$/,
    ordering: /^-(rating|added)$/,
    metacritic: /^\d{1,3},\d{1,3}$/,
    dates: /^\d{4}-\d\d-\d\d,\d{4}-\d\d-\d\d$/
};

// Baru selama 6 jam; setelah itu salinan lama tetap dipakai sambil diperbarui, atau selama RAWG bermasalah
const CACHE = 'public, s-maxage=21600, stale-while-revalidate=86400, stale-if-error=604800';

const reply = (status, body, cache = 'no-store') => new Response(body, {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache }
});
const fail = (status, error) => reply(status, JSON.stringify({ error }));

export default {
    async fetch(request) {
        if (request.method !== 'GET') return fail(405, 'Hanya menerima GET.');

        const { path, ...params } = Object.fromEntries(new URL(request.url).searchParams);
        const isAllowed = PATH.test(path) && Object.entries(params).every(([name, value]) => Object.hasOwn(PARAMS, name) && PARAMS[name].test(value));
        if (!isAllowed) return fail(400, 'Permintaan tidak dikenal.');

        const key = process.env.RAWG_API_KEY;
        if (!key) return fail(500, 'RAWG_API_KEY belum diisi di Vercel.');

        try {
            const response = await fetch(`${BASE_URL}${path}?${new URLSearchParams({ ...params, key })}`, { signal: AbortSignal.timeout(TIMEOUT) });
            if (response.status === 404) return fail(404, 'Tidak ada di RAWG.');
            if (!response.ok) throw new Error(`RAWG menjawab ${response.status}`);
            // RAWG menulis kunci di alamat halaman berikutnya ("next"), jadi harus dibuang dulu
            return reply(200, JSON.stringify(await response.json()).replaceAll(key, ''), CACHE);
        } catch (error) {
            console.error(path, error.message);
            return fail(502, 'RAWG sedang tidak bisa dihubungi.');
        }
    }
};
