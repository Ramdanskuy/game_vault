/* assets/js/sync.js — menyamakan rak di LocalStorage dengan database

   Halaman selalu membaca dan menulis LocalStorage, jadi tetap cepat dan jalan tanpa internet. Di sini
   disimpan juga salinan terakhir yang sudah sama dengan database ("dasar"). Dengan membandingkan dasar,
   isi lokal, dan isi database, ketahuan pihak mana yang berubah, termasuk game yang dihapus. */
import { CloudError, readShelf, writeShelf } from './cloud.js';
import { toPublic } from './share.js';
import { Storage } from './storage.js';

const BASE_KEY = 'gamevault_sync';
const CHUNK = 400; // jumlah game per kiriman
const RETRIES = 4;
const PROFILE = ['username', 'bio', 'avatarDataUrl', 'joinDate']; // ditambah "share" bila rak publik aktif
const EMPTY = { version: null, profile: {}, goals: {}, games: {} };

const stable = (object) => object && JSON.stringify(Object.entries(object).filter(([, value]) => value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));
const same = (a, b) => stable(a) === stable(b);

/**
 * Gabungkan satu data (undefined = tidak ada). Bila hanya satu pihak yang berubah, pihak itu yang dipakai.
 * Bila dua-duanya berubah, digabung per isian dan isian lokal menang. Menghapus kalah dari mengubah,
 * supaya catatan yang baru ditulis di perangkat lain tidak ikut hilang.
 */
export function merge(base, local, remote) {
    if (same(local, base)) return remote;
    if (same(remote, base) || !remote) return local;
    if (!local) return remote;
    const result = {};
    for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
        const value = local[key] !== base?.[key] ? local[key] : remote[key];
        if (value !== undefined) result[key] = value;
    }
    return result;
}

const allBases = () => JSON.parse(localStorage.getItem(BASE_KEY)) || {};
const getBase = (uid) => allBases()[uid] || EMPTY;

export function saveBase(uid, base) {
    const { [uid]: old, ...others } = allBases();
    localStorage.setItem(BASE_KEY, JSON.stringify(base ? { ...others, [uid]: base } : others));
}

export const profileOf = (user) => ({
    ...Object.fromEntries(PROFILE.map(field => [field, user[field] ?? null])),
    ...(user.share && { share: user.share })
});

const keyOf = (game) => String(game.rawgId ?? game.id);

/** Isi lokal dalam bentuk yang sama dengan database. id dan userId hanya berlaku di perangkat ini. */
function localShelf(uid) {
    const user = Storage.getUsers().find(item => item.id === uid);
    const games = {};
    for (const { id, userId, ...game } of Storage.getUserCollection(uid)) games[keyOf({ id, ...game })] = game;
    return { profile: profileOf(user), goals: Storage.getSettings(uid).goals || {}, games };
}

/** Tulis hasil gabungan ke LocalStorage. Mengembalikan true bila ada yang berubah. */
function applyLocal(uid, local, merged) {
    let changed = false;
    if (!same(local.profile, merged.profile)) {
        Storage.saveUsers(Storage.getUsers().map(user => (user.id === uid ? { ...user, share: undefined, ...merged.profile } : user)));
        changed = true;
    }
    if (!same(local.goals, merged.goals)) {
        Storage.saveSettings(uid, { goals: merged.goals });
        changed = true;
    }
    const pulled = Object.keys({ ...local.games, ...merged.games }).filter(key => !same(local.games[key], merged.games[key]));
    if (pulled.length) {
        const waiting = new Set(pulled);
        const collections = Storage.getCollections().flatMap(game => {
            const key = keyOf(game);
            if (game.userId !== uid || !waiting.delete(key)) return [game];
            return merged.games[key] ? [{ id: game.id, userId: uid, ...merged.games[key] }] : [];
        });
        for (const key of waiting) collections.push({ id: `${uid}-${key}`, userId: uid, ...merged.games[key] });
        Storage.saveCollections(collections);
        changed = true;
    }
    return changed;
}

function pendingGames(from, to) {
    return Object.keys({ ...from, ...to }).filter(key => !same(from[key], to[key])).map(key => [key, to[key] || null]);
}

/** Ada perubahan lokal yang belum sampai ke database? */
export function hasPending(uid) {
    const base = getBase(uid);
    const local = localShelf(uid);
    return !base.version || !same(base.profile, local.profile) || !same(base.goals, local.goals)
        || pendingGames(base.games, local.games).length > 0;
}

/**
 * Satu putaran sinkronisasi. Mengembalikan true bila rak lokal berubah karena perangkat lain.
 * signedIn = pengguna baru saja memasukkan kata sandi, jadi akunnya pasti masih ada. Penanda "deleted"
 * waktu itu berarti penghapusan akun dulu terputus sebelum selesai, dan raknya dimulai lagi dari kosong.
 */
async function syncOnce(uid, signedIn) {
    let changed = false;
    for (let attempt = 1; ; attempt++) {
        let base = getBase(uid);
        const remote = await readShelf(uid, base.version);
        if (remote?.deleted && !signedIn) throw new CloudError('ACCOUNT_DELETED');
        // Belum ada apa-apa di database: semua isi lokal dianggap baru
        const empty = !remote || remote.deleted;
        if (empty) base = EMPTY;
        const target = empty ? { ...EMPTY, version: remote?.version ?? null } : { ...remote, games: remote.games || base.games };

        // Mulai dari sini sampai kiriman pertama tidak ada jeda, jadi perubahan pengguna tidak terselip
        const local = localShelf(uid);
        const merged = {
            profile: merge(base.profile, local.profile, target.profile),
            goals: merge(base.goals, local.goals, target.goals),
            games: {}
        };
        for (const key of Object.keys({ ...base.games, ...local.games, ...target.games })) {
            const game = merge(base.games[key], local.games[key], target.games[key]);
            if (game) merged.games[key] = game;
        }
        changed = applyLocal(uid, local, merged) || changed;
        if (!empty) saveBase(uid, target);

        try {
            await push(uid, target, merged);
            return changed;
        } catch (error) {
            // Perangkat lain menyimpan lebih dulu: ambil isinya, gabungkan, lalu kirim ulang
            if (error.code !== 'CONFLICT' || attempt === RETRIES) throw error;
        }
    }
}

/** Rak publik ikut dalam kiriman yang sama, jadi isinya tidak pernah berbeda dari rak pribadi */
async function push(uid, base, { profile, goals, games }) {
    const pending = pendingGames(base.games, games);
    const saved = { version: base.version, profile, goals, games: { ...base.games } };
    if (base.version && !pending.length && same(base.profile, profile) && same(base.goals, goals)) return;
    const oldShare = base.profile.share;
    const removed = oldShare && oldShare !== profile.share ? { [oldShare]: null } : {};
    do {
        const chunk = Object.fromEntries(pending.splice(0, CHUNK));
        const shares = profile.share && !pending.length ? { ...removed, [profile.share]: toPublic(profile, games) } : removed;
        saved.version = await writeShelf(uid, saved.version, { profile, goals, games: chunk, shares });
        for (const [key, game] of Object.entries(chunk)) {
            if (game) saved.games[key] = game;
            else delete saved.games[key];
        }
        saveBase(uid, saved);
    } while (pending.length);
}

async function eraseOnce(uid) {
    for (let attempt = 1; ; attempt++) {
        const shelf = await readShelf(uid);
        const keys = Object.keys(shelf?.games || {});
        const share = shelf?.profile.share;
        const shares = share ? { [share]: null } : {};
        let version = shelf?.version ?? null;
        try {
            do {
                const games = Object.fromEntries(keys.splice(0, CHUNK).map(key => [key, null]));
                const user = keys.length ? { profile: shelf.profile, goals: shelf.goals } : { deleted: true };
                version = await writeShelf(uid, version, { ...user, games, shares });
            } while (keys.length);
            return;
        } catch (error) {
            if (error.code !== 'CONFLICT' || attempt === RETRIES) throw error;
        }
    }
}

/** Dua tab yang terbuka bersamaan bergantian, supaya tidak saling menimpa */
const inTurn = (action) => (navigator.locks ? navigator.locks.request('gamevault-sync', action) : action());

export const sync = (uid, signedIn = false) => inTurn(() => syncOnce(uid, signedIn));

/** Kosongkan isi akun di database; yang tersisa hanya penanda "deleted" */
export const erase = (uid) => inTurn(() => eraseOnce(uid));
