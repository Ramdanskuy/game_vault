import './browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Auth } from '../assets/js/auth.js';
import { Storage } from '../assets/js/storage.js';
import { Validation } from '../assets/js/validation.js';

test('daftar, masuk, dan keluar', () => {
    Auth.register(' budi ', 'Budi@Contoh.com ', 'rahasia1');
    assert.equal(Auth.login('budi@contoh.com', 'salah').success, false);
    assert.equal(Auth.isLoggedIn(), false);
    assert.equal(Auth.login('BUDI@contoh.com', 'rahasia1').user.username, 'budi');
    assert.equal('password' in Auth.getCurrentUser(), false); // sesi tidak menyimpan kata sandi
    Auth.logout();
    assert.equal(Auth.isLoggedIn(), false);
});

test('akun demo tetap bisa masuk setelah datanya diubah atau dihapus', () => {
    Storage.saveUsers(Storage.getUsers().map(user => ({ ...user, email: 'lain@contoh.com', password: 'gantibaru' })));
    assert.equal(Auth.loginDemo().success, true);
    Storage.saveUsers([]);
    assert.equal(Auth.loginDemo().success, true);
    assert.equal(Storage.getUsers().length, 1);
});

test('rak tiap pengguna terpisah', () => {
    Storage.saveCollections([]);
    Storage.addGameToCollection({ id: 'a', userId: '1', title: 'A' });
    Storage.addGameToCollection({ id: 'b', userId: '2', title: 'B' });
    assert.deepEqual(Storage.getUserCollection('1').map(game => game.id), ['a']);
    assert.equal(Storage.updateGameInCollection('a', { rating: 5 }).rating, 5);
    assert.equal(Storage.updateGameInCollection('tidak ada', {}), null);
    Storage.deleteGameFromCollection('a');
    assert.deepEqual(Storage.getCollections().map(game => game.id), ['b']);
});

test('pengaturan baru tidak menghapus pengaturan lain', () => {
    Storage.saveSettings('1', { theme: 'light' });
    Storage.saveSettings('1', { goals: { 2026: 5 } });
    assert.deepEqual(Storage.getSettings('1'), { theme: 'light', goals: { 2026: 5 } });
});

test('validasi formulir akun', () => {
    assert.ok(Validation.validateEmail('bukan-email'));
    assert.equal(Validation.validateEmail('a@b.co'), null);
    assert.ok(Validation.validatePassword('12345'));
    assert.ok(Validation.validateUsername(' a '));
    assert.ok(Validation.validateConfirmPassword('rahasia1', 'rahasia2'));
});
