import './browser.js';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Storage } from '../assets/js/storage.js';
import { allTags, hasTag, joinTags, renameTag } from '../assets/js/tags.js';

const tagsOf = (userId) => Storage.getUserCollection(userId).map(game => game.tags);
const save = (...tags) => Storage.saveCollections([
    ...tags.map((value, index) => ({ id: `u${index}`, userId: 'u', title: 'x', tags: value })),
    { id: 'lain', userId: 'lain', title: 'y', tags: 'Santai' }
]);
beforeEach(() => localStorage.clear());

test('nama koleksi dirapikan dan tidak dobel', () => {
    assert.equal(joinTags(['  Main   bareng ', 'main BARENG', '', 'Pendek,Santai', null, undefined]), 'Main bareng, Pendek, Santai');
    assert.equal(joinTags(['main bareng'], ['Main bareng']), 'Main bareng');
    assert.equal(joinTags(['🎮'.repeat(40)]), '🎮'.repeat(30));
    assert.equal(joinTags([]), '');
    assert.equal(joinTags(Array.from({ length: 60 }, (_, i) => `k${i}`)).split(', ').length, 50);
});

test('daftar koleksi menggabungkan semua game, urut abjad', () => {
    const games = [{ tags: 'Santai, Main bareng' }, { tags: 'santai' }, {}, { tags: '' }];
    assert.deepEqual(allTags(games), ['Main bareng', 'Santai']);
    assert.deepEqual(games.map(game => hasTag(game, 'Santai')), [true, true, false, false]);
    assert.equal(allTags(Array.from({ length: 80 }, (_, i) => ({ tags: `k${i}` }))).length, 80);
});

test('ganti nama berlaku di semua game milik pengguna itu saja', () => {
    save('Santai, Pendek', 'santai', 'Pendek', undefined);
    renameTag('u', 'Santai', 'Akhir pekan');
    assert.deepEqual(tagsOf('u'), ['Akhir pekan, Pendek', 'Akhir pekan', 'Pendek', undefined]);
    assert.deepEqual(tagsOf('lain'), ['Santai']);
});

test('ganti nama ke koleksi yang sudah ada menggabungkan keduanya', () => {
    save('Santai, Pendek', 'Santai');
    renameTag('u', 'Santai', 'pendek');
    assert.deepEqual(tagsOf('u'), ['Pendek', 'Pendek']);
    renameTag('u', 'Pendek', 'PENDEK');
    assert.deepEqual(tagsOf('u'), ['PENDEK', 'PENDEK']);
});

test('menghapus koleksi tidak menghapus game', () => {
    save('Santai, Pendek', 'Santai');
    renameTag('u', 'Santai', '');
    assert.deepEqual(tagsOf('u'), ['Pendek', '']);
});
