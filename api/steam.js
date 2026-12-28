/* api/steam.js — mengambil daftar game dari profil Steam publik, supaya kunci Steam tidak sampai ke browser.
   Contoh: /api/steam?user=gabelogannewell atau /api/steam?user=76561197960287930
   Pesan di "error" langsung ditampilkan ke pengguna oleh assets/js/steam.js. */
import { fail, reply } from './_reply.js';

const BASE_URL = 'https://api.steampowered.com';
const TIMEOUT = 20000;
const STEAM_ID = /^7656119\d{10}$/;
const USER = /^[\w-]{2,32}$/;

async function ask(path, params) {
    const query = new URLSearchParams({ key: process.env.STEAM_API_KEY, ...params });
    const response = await fetch(`${BASE_URL}${path}?${query}`, { signal: AbortSignal.timeout(TIMEOUT) });
    if (!response.ok) throw new Error(`Steam menjawab ${response.status}`);
    return (await response.json()).response;
}

export default {
    async fetch(request) {
        if (request.method !== 'GET') return fail(405, 'Hanya menerima GET.');
        const user = new URL(request.url).searchParams.get('user') || '';
        if (!USER.test(user)) return fail(400, 'Tautan atau ID Steam itu tidak dikenal.');
        if (!process.env.STEAM_API_KEY) return fail(503, 'Impor Steam belum diaktifkan di situs ini.');

        try {
            let steamid = user;
            if (!STEAM_ID.test(user)) {
                ({ steamid } = await ask('/ISteamUser/ResolveVanityURL/v1/', { vanityurl: user }));
                if (!steamid) return fail(404, 'Profil Steam itu tidak ditemukan. Periksa lagi tautannya.');
            }
            const { games, game_count: count } = await ask('/IPlayerService/GetOwnedGames/v1/',
                { steamid, include_appinfo: 'true', include_played_free_games: 'true' });
            // Steam menjawab kosong, bukan error, bila detail game disembunyikan
            if (!games && count !== 0) return fail(403, 'Daftar game di profil ini tidak publik. Ubah "Detail game" menjadi Publik di pengaturan privasi Steam, lalu coba lagi.');

            return reply(200, {
                games: (games || []).filter(game => game.name).map(game => ({
                    appId: game.appid,
                    name: game.name,
                    minutes: game.playtime_forever || 0,
                    recentMinutes: game.playtime_2weeks || 0
                }))
            });
        } catch (error) {
            console.error(error.message);
            return fail(502, 'Steam sedang tidak bisa dihubungi. Coba lagi sebentar lagi.');
        }
    }
};
