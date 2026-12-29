/* tests/ui/server.js — pengganti Vercel untuk tes tampilan: menyajikan halaman dan menjalankan api/ yang asli.
   Hanya RAWG, Steam, dan Gemini di belakangnya yang ditiru, jadi tes tidak butuh kunci dan tidak memakai kuota. */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import rawg from '../../api/rawg.js';
import recommend from '../../api/recommend.js';
import steam from '../../api/steam.js';

const ROOT = new URL('../../', import.meta.url);
const PORT = 8145;
const API = { '/api/rawg': rawg, '/api/steam': steam, '/api/recommend': recommend };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
// config.js asli di komputer ini tidak pernah dipakai, supaya tes tidak menyentuh layanan sungguhan
const CONFIG = "export const FIREBASE_API_KEY = '';\nexport const FIREBASE_PROJECT_ID = '';\n";

process.env.RAWG_API_KEY = 'kuncirawgtiruan';
process.env.STEAM_API_KEY = 'kuncisteamtiruan';
process.env.GEMINI_API_KEY = 'kuncigeminitiruan';
process.env.FIREBASE_API_KEY = 'k';
process.env.AI_USER_ID = 'uid1'; // akun pertama yang mendaftar di tests/firebase.js

const inDays = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
const game = (id, name, released, added = 100) => ({
    id, name, released, added, rating: 4.2, metacritic: 90,
    background_image: `https://media.rawg.io/media/games/${id}.jpg`,
    genres: [{ name: 'Action' }],
    platforms: [{ platform: { name: 'PC' } }]
});
const GAMES = [
    game(1, 'Hades', '2020-09-17'), game(2, 'Celeste', '2018-01-25'), game(3, 'Stardew Valley', '2016-02-25'),
    game(4, 'Game Masa Depan', inDays(60)),
    ...Array.from({ length: 25 }, (_, index) => game(100 + index, `Seri ${index + 1}`, '2019-01-01', 10))
];
const LIBRARY = [
    { appid: 11, name: 'The Witcher® 3: Wild Hunt', playtime_forever: 6000 },
    { appid: 12, name: 'Hades™', playtime_forever: 1260, playtime_2weeks: 60 },
    { appid: 13, name: 'Celeste', playtime_forever: 90 },
    { appid: 14, name: 'Stardew Valley', playtime_forever: 0 },
    { appid: 15, name: 'Game Tanpa RAWG', playtime_forever: 60 }
];
const PLAYERS = { pemain: '76561190000000001', tertutup: '76561190000000002' };

function fakeRawg({ pathname, searchParams }) {
    if (pathname.endsWith('/screenshots')) return { results: [{ image: 'https://media.rawg.io/media/screenshots/1.jpg' }] };
    if (pathname.endsWith('/stores')) return { results: [] };
    const id = /\/(\d+)$/.exec(pathname)?.[1];
    if (id) return { ...GAMES.find(item => item.id === Number(id)), description_raw: 'Deskripsi dari RAWG.', developers: [{ name: 'Studio Tiruan' }] };
    const search = (searchParams.get('search') || '').toLowerCase().replace(/[™®]/g, '');
    if (search === 'gangguan') return null;
    const [from, to] = (searchParams.get('dates') || '0000,9999').split(',');
    const found = GAMES.filter(item => item.name.toLowerCase().includes(search) && item.released >= from && item.released <= to);
    const size = Number(searchParams.get('page_size'));
    const start = (Number(searchParams.get('page') || 1) - 1) * size;
    return { count: found.length, results: found.slice(start, start + size) };
}

function fakeSteam({ pathname, searchParams }) {
    if (pathname.includes('ResolveVanityURL')) {
        const steamid = PLAYERS[searchParams.get('vanityurl')];
        return { response: steamid ? { success: 1, steamid } : { success: 42 } };
    }
    return { response: searchParams.get('steamid') === PLAYERS.pemain ? { game_count: LIBRARY.length, games: LIBRARY } : {} };
}

/** Seperti AI sungguhan, jawabannya memuat judul karangan dan game yang sudah ada di rak */
function fakeGemini(body) {
    const { rak, lewati } = JSON.parse(body.contents[0].parts[0].text);
    const titles = lewati.length ? ['Seri 1'] : ['Celeste', 'Judul Karangan AI', rak[0].title, 'Stardew Valley'];
    const picks = titles.map(title => ({ title, year: parseInt(GAMES.find(item => item.name === title)?.released, 10) || 2020, series: title, reason: `Kamu suka ${rak[0].title}, jadi coba yang ini.` }));
    return { candidates: [{ content: { parts: [{ text: JSON.stringify({ picks }) }] } }] };
}

const FAKES = {
    'api.rawg.io': fakeRawg,
    'api.steampowered.com': fakeSteam,
    'generativelanguage.googleapis.com': (url, body) => fakeGemini(body),
    'identitytoolkit.googleapis.com': (url, { idToken }) => ({ users: [{ localId: /^token-(.+)\//.exec(idToken)[1] }] })
};

globalThis.fetch = async (address, { body } = {}) => {
    const url = new URL(address);
    const data = FAKES[url.hostname](url, body && JSON.parse(body));
    return data ? Response.json(data) : new Response('gangguan', { status: 500 });
};

http.createServer(async (request, response) => {
    const url = new URL(request.url, `http://127.0.0.1:${PORT}`);
    const send = (status, type, body) => response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
    if (API[url.pathname]) {
        const answer = await API[url.pathname].fetch(new Request(url, {
            method: request.method,
            headers: { Authorization: request.headers.authorization || '' },
            ...(request.method === 'POST' && { body: Buffer.concat(await request.toArray()) })
        }));
        return send(answer.status, answer.headers.get('Content-Type'), await answer.text());
    }
    if (url.pathname === '/assets/js/config.js') return send(200, TYPES['.js'], CONFIG);
    try {
        const file = url.pathname === '/' ? '/index.html' : url.pathname;
        send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(new URL(`.${file}`, ROOT)));
    } catch (error) {
        send(404, 'text/html', 'Tidak ada');
    }
}).listen(PORT, '127.0.0.1');
