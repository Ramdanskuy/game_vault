/* assets/js/share.js — rak publik: memilih data yang dibagikan, dan memeriksa data yang diterima */
import { STATUSES } from './status.js';

const MAX_GAMES = 3000; // satu dokumen Firestore paling besar 1 MB

/** Kode acak, jadi tautannya tidak bisa ditebak dari nama atau email */
export const newShareId = () => crypto.randomUUID().replaceAll('-', '');

export const isShareId = (id) => /^[0-9a-f]{32}$/.test(id);

export const shareUrl = (id) => new URL(`shared.html?id=${id}`, window.location.href).href;

/** Hanya ini yang bisa dilihat orang lain. Email, bio, catatan, koleksi, jam main, dan target sengaja tidak ikut. */
export function toPublic({ username, avatarDataUrl }, games) {
    const newest = Object.values(games).sort((a, b) => String(b.dateAdded).localeCompare(String(a.dateAdded)));
    return {
        username,
        avatar: avatarDataUrl || '',
        games: JSON.stringify(newest.slice(0, MAX_GAMES)
            .map(({ title, coverImage, status, rating }) => ({ title, coverImage, status, rating })))
    };
}

/** Isinya ditulis orang lain dan bisa saja tidak lewat aplikasi ini, jadi semuanya diperiksa dulu */
export function fromPublic({ username, avatar, games }) {
    const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
    let list = [];
    try {
        list = JSON.parse(games);
    } catch (error) {
        console.error(error);
    }
    return {
        username: text(username, 60) || 'Tanpa nama',
        avatarDataUrl: /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(avatar) ? avatar : null,
        games: (Array.isArray(list) ? list : []).slice(0, MAX_GAMES).map(game => ({
            title: text(game?.title, 200),
            // Hanya gambar RAWG, supaya pemilik rak tidak bisa melacak pengunjung lewat gambar di server lain
            coverImage: /^https:\/\/media\.rawg\.io\//.test(game?.coverImage) ? game.coverImage : '',
            status: STATUSES.some(status => status.value === game?.status) ? game.status : 'Wishlist',
            rating: [1, 2, 3, 4, 5].includes(game?.rating) ? game.rating : 0
        })).filter(game => game.title)
    };
}
