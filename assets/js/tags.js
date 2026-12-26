/* assets/js/tags.js — koleksi buatan pengguna. Disimpan di game.tags sebagai "Main bareng, Game pendek",
   sama seperti genre. Huruf besar dan kecil dianggap sama. */
import { Storage } from './storage.js';
import { listOf } from './ui.js';

export const MAX_TAG_LENGTH = 30;
const MAX_TAGS = 50; // per game

const same = (a, b) => a.toLowerCase() === b.toLowerCase();
const clean = (name) => [...name.replace(/\s+/g, ' ').trim()].slice(0, MAX_TAG_LENGTH).join('').trim();

/** Nama yang rapi dan tidak dobel. known = nama yang sudah ada; ejaannya dipakai lagi bila cocok. */
function uniqueTags(names, known = []) {
    const result = [];
    for (const name of names.flatMap(name => listOf(name)).map(clean)) {
        if (name && !result.some(item => same(item, name))) result.push(known.find(item => same(item, name)) ?? name);
    }
    return result;
}

/** Isi game.tags dari daftar nama; satu nama boleh berisi beberapa yang dipisah koma */
export const joinTags = (names, known) => uniqueTags(names, known).slice(0, MAX_TAGS).join(', ');

export const hasTag = (game, tag) => listOf(game.tags).some(item => same(item, tag));

/** Semua nama koleksi yang dipakai, urut abjad */
export const allTags = (games) => uniqueTags(games.map(game => game.tags)).sort((a, b) => a.localeCompare(b, 'id'));

/** Ganti nama koleksi di semua game. Nama kosong berarti koleksinya dihapus; gamenya tetap ada. */
export function renameTag(userId, from, to) {
    const known = allTags(Storage.getUserCollection(userId)).filter(tag => !same(tag, from));
    Storage.saveCollections(Storage.getCollections().map(game => (game.userId === userId && hasTag(game, from)
        ? { ...game, tags: joinTags(listOf(game.tags).map(tag => (same(tag, from) ? to : tag)), known) }
        : game)));
}
