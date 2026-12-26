import { useDevice } from './browser.js';
import { createFirebase } from './firebase.js';
import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { changeEmail, deleteOnline, isOnlineUser, loginOnline, logoutOnline, moveOnline, refreshEmail, registerOnline, setShare, syncStatus } from '../assets/js/account.js';
import { Auth } from '../assets/js/auth.js';
import { getSession, isCloudReady, readPublicShelf, setConfig } from '../assets/js/cloud.js';
import { getGoals, saveGoals } from '../assets/js/goal.js';
import { fromPublic } from '../assets/js/share.js';
import { DEMO_USER, Storage } from '../assets/js/storage.js';
import { hasPending, merge, sync } from '../assets/js/sync.js';

const EMAIL = 'budi@contoh.com';
const PASSWORD = 'rahasia1';
let firebase;
let uid;

const add = (rawgId, fields = {}) => Storage.addGameToCollection({ id: `lokal-${rawgId}`, userId: uid, rawgId, title: `Game ${rawgId}`, status: 'Wishlist', rating: 0, hours: 0, favorite: false, notes: '', ...fields });
const shelf = () => Storage.getUserCollection(uid);
const game = (rawgId) => shelf().find(item => item.rawgId === rawgId);
const edit = (rawgId, fields) => Storage.updateGameInCollection(game(rawgId).id, fields);
const titles = () => shelf().map(item => item.title).sort();
const on = async (device, action) => {
    useDevice(device);
    await action?.();
    await sync(uid);
};

/** Akun dengan dua game, sudah terbuka di laptop dan HP */
beforeEach(async () => {
    firebase = createFirebase();
    globalThis.fetch = firebase.fetch;
    setConfig({ FIREBASE_API_KEY: 'k', FIREBASE_PROJECT_ID: 'tes' });
    for (const device of ['hp', 'laptop']) {
        useDevice(device);
        localStorage.clear();
    }
    await registerOnline(' budi ', 'Budi@Contoh.com', PASSWORD);
    uid = Auth.getCurrentUser().id;
    await on('laptop', () => { add(1); add(2, { hours: 12.5, notes: 'seru' }); saveGoals(uid, { 2026: 5 }); });
    useDevice('hp');
    await loginOnline(EMAIL, PASSWORD);
});

test('rak, profil, dan target ikut terbuka di perangkat lain', () => {
    assert.deepEqual(titles(), ['Game 1', 'Game 2']);
    assert.deepEqual([game(2).hours, game(2).notes, game(2).favorite], [12.5, 'seru', false]);
    assert.deepEqual(getGoals(uid), { 2026: 5 });
    assert.equal(Auth.getCurrentUser().username, 'budi');
    assert.equal(isOnlineUser(uid), true);
});

test('kata sandi tidak disimpan di browser maupun database', () => {
    const saved = ['gamevault_users', 'gamevault_cloud', 'gamevault_sync', 'gamevault_currentUser'].map(key => localStorage.getItem(key)).join();
    assert.doesNotMatch(saved + JSON.stringify([...firebase.docs]), new RegExp(PASSWORD));
});

test('ubah dan hapus sampai ke perangkat lain', async () => {
    await on('hp', () => { edit(1, { status: 'Completed', rating: 4 }); Storage.deleteGameFromCollection(game(2).id); });
    await on('laptop');
    assert.deepEqual(titles(), ['Game 1']);
    assert.deepEqual([game(1).status, game(1).rating, game(1).id], ['Completed', 4, 'lokal-1']);
});

test('perubahan saat offline dikirim setelah tersambung lagi', async () => {
    firebase.online = false;
    useDevice('hp');
    add(3);
    await assert.rejects(sync(uid), { code: 'OFFLINE' });
    assert.equal(hasPending(uid), true);
    firebase.online = true;
    await on('hp');
    assert.equal(hasPending(uid), false);
    await on('laptop');
    assert.deepEqual(titles(), ['Game 1', 'Game 2', 'Game 3']);
});

test('isian berbeda dari game yang sama digabung', async () => {
    useDevice('hp');
    edit(1, { notes: 'dari hp' });
    await on('laptop', () => edit(1, { rating: 5 }));
    await on('hp');
    await on('laptop');
    assert.deepEqual([game(1).notes, game(1).rating], ['dari hp', 5]);
});

test('menghapus kalah dari catatan baru di perangkat lain', async () => {
    useDevice('hp');
    Storage.deleteGameFromCollection(game(1).id);
    await on('laptop', () => edit(1, { notes: 'jangan hilang' }));
    await on('hp');
    assert.equal(game(1).notes, 'jangan hilang');
});

test('game yang sama ditambahkan di dua perangkat tidak dobel', async () => {
    useDevice('hp');
    add(7);
    await on('laptop', () => add(7));
    await on('hp');
    await on('laptop');
    assert.equal(shelf().filter(item => item.rawgId === 7).length, 1);
});

test('kiriman yang didahului perangkat lain diulang tanpa menimpa', async () => {
    firebase.beforeCommit = async () => {
        await on('laptop', () => add(8));
        useDevice('hp');
    };
    await on('hp', () => add(9));
    assert.deepEqual(titles(), ['Game 1', 'Game 2', 'Game 8', 'Game 9']);
    await on('laptop');
    assert.deepEqual(titles(), ['Game 1', 'Game 2', 'Game 8', 'Game 9']);
});

test('rak yang tidak berubah tidak dibaca ulang seluruhnya', async () => {
    await on('hp');
    const before = firebase.lists;
    await on('hp');
    assert.equal(firebase.lists, before);
});

test('rak besar dikirim dan dibaca bertahap', async () => {
    await on('laptop', () => Storage.saveCollections([...Storage.getCollections(),
        ...Array.from({ length: 900 }, (_, i) => ({ id: `b${i}`, userId: uid, rawgId: 1000 + i, title: `B${i}` }))]));
    await on('hp');
    assert.equal(shelf().length, 902);
});

test('database yang dikosongkan tidak menghapus rak lokal', async () => {
    firebase.docs.clear();
    await on('laptop');
    assert.deepEqual(titles(), ['Game 1', 'Game 2']);
    assert.equal(firebase.docs.size, 3);
});

test('keluar menghapus salinan di browser, kecuali ada yang belum terkirim', async () => {
    await logoutOnline(uid);
    assert.deepEqual([shelf().length, Auth.isLoggedIn(), getSession()], [0, false, null]);
    assert.equal(Storage.getUsers().some(user => user.id === uid), false);

    useDevice('laptop');
    add(4);
    firebase.online = false;
    await logoutOnline(uid);
    assert.equal(shelf().length, 3);
    firebase.online = true;
    await loginOnline(EMAIL, PASSWORD);
    assert.equal(hasPending(uid), false);
});

test('kata sandi yang diganti mengakhiri sesi di perangkat lain tanpa menghapus rak', async () => {
    firebase.users.get(EMAIL).generation++;
    localStorage.setItem('gamevault_cloud', JSON.stringify({ ...getSession(), expiresAt: 0 }));
    await assert.rejects(sync(uid), { code: 'SESSION_ENDED' });
    assert.equal(shelf().length, 2);
});

test('token yang habis masa berlakunya diperbarui sendiri', async () => {
    localStorage.setItem('gamevault_cloud', JSON.stringify({ ...getSession(), expiresAt: 0 }));
    await on('hp');
    assert.ok(getSession().expiresAt > Date.now());
});

test('gagal masuk tidak meninggalkan akun setengah jadi', async () => {
    useDevice('baru');
    localStorage.clear();
    await assert.rejects(loginOnline(EMAIL, 'salah123'), { message: 'Email atau kata sandi salah.' });
    assert.deepEqual([Storage.getUsers().length, getSession(), Auth.isLoggedIn()], [0, null, false]);
    await assert.rejects(registerOnline('x', EMAIL, PASSWORD), { code: 'EMAIL_EXISTS' });
});

test('akun lokal dipindahkan beserta rak dan targetnya', async () => {
    useDevice('lama');
    localStorage.clear();
    const local = Auth.register('siti', 'siti@contoh.com', 'lokal123');
    Storage.addGameToCollection({ id: 's1', userId: local.id, rawgId: 50, title: 'S' });
    Storage.addGameToCollection({ id: 'd1', userId: DEMO_USER.id, rawgId: 50, title: 'Demo' });
    saveGoals(local.id, { 2026: 9 });
    await moveOnline(local, PASSWORD);

    const id = Auth.getCurrentUser().id;
    assert.equal(isOnlineUser(id), true);
    assert.deepEqual(Storage.getUserCollection(id).map(item => item.title), ['S']);
    assert.equal(Storage.getUserCollection(DEMO_USER.id).length, 1);
    assert.deepEqual([getGoals(id), getGoals(local.id)], [{ 2026: 9 }, {}]);
    assert.equal('password' in Storage.getUsers().find(user => user.id === id), false);
    assert.equal(hasPending(id), false);
});

test('akun lokal yang emailnya sudah online digabung', async () => {
    useDevice('lama');
    localStorage.clear();
    const local = Auth.register('budi lama', EMAIL, 'lokal123');
    Storage.addGameToCollection({ id: 's1', userId: local.id, rawgId: 60, title: 'Game 60' });
    await moveOnline(local, PASSWORD);
    assert.deepEqual(titles(), ['Game 1', 'Game 2', 'Game 60']);
});

const NEW_EMAIL = 'budi.baru@contoh.com';
const savedEmails = () => [Auth.getCurrentUser().email, Storage.getUsers().find(user => user.id === uid).email];

test('email berganti setelah tautannya diklik, dan raknya tetap ada', async () => {
    await changeEmail(Auth.getCurrentUser(), PASSWORD, ' Budi.Baru@Contoh.com ');
    assert.deepEqual(firebase.mails.map(mail => mail.to), [NEW_EMAIL]);
    assert.equal(await refreshEmail(uid), null); // belum diklik
    assert.deepEqual(savedEmails(), [EMAIL, EMAIL]);

    add(3); // belum sempat terkirim
    firebase.mails[0].click();
    assert.equal(await refreshEmail(uid), null);
    assert.equal(syncStatus().code, 'SESSION_ENDED');
    await assert.rejects(sync(uid), { code: 'SESSION_ENDED' });
    await logoutOnline(uid);
    await assert.rejects(loginOnline(EMAIL, PASSWORD), { code: 'INVALID_LOGIN_CREDENTIALS' });
    await loginOnline(NEW_EMAIL, PASSWORD);
    assert.deepEqual(savedEmails(), [NEW_EMAIL, NEW_EMAIL]);
    assert.deepEqual([titles(), hasPending(uid)], [['Game 1', 'Game 2', 'Game 3'], false]);

    useDevice('laptop');
    await refreshEmail(uid);
    await assert.rejects(sync(uid), { code: 'SESSION_ENDED' });
    await loginOnline(NEW_EMAIL, PASSWORD);
    assert.deepEqual([savedEmails()[0], titles().length], [NEW_EMAIL, 3]);
});

test('email yang berganti tanpa mengakhiri sesi ikut diperbarui', async () => {
    firebase.users.set(NEW_EMAIL, firebase.users.get(EMAIL));
    firebase.users.delete(EMAIL);
    assert.equal(await refreshEmail(uid), NEW_EMAIL);
    assert.deepEqual(savedEmails(), [NEW_EMAIL, NEW_EMAIL]);
    assert.equal(await refreshEmail(uid), null);
});

test('token yang ditolak diperbarui dulu sebelum sesi dianggap berakhir', async () => {
    const fetch = globalThis.fetch;
    let rejected = 0;
    globalThis.fetch = (url, options) => (url.includes(':lookup?') && !rejected++
        ? Promise.resolve({ ok: false, status: 400, json: async () => ({ error: { message: 'INVALID_ID_TOKEN' } }) }) : fetch(url, options));
    firebase.users.set(NEW_EMAIL, firebase.users.get(EMAIL));
    firebase.users.delete(EMAIL);
    assert.equal(await refreshEmail(uid), NEW_EMAIL);
    await on('hp');
});

test('ganti email butuh kata sandi yang benar dan internet', async () => {
    await assert.rejects(changeEmail(Auth.getCurrentUser(), 'salah123', NEW_EMAIL), { code: 'INVALID_LOGIN_CREDENTIALS' });
    firebase.online = false;
    await assert.rejects(changeEmail(Auth.getCurrentUser(), PASSWORD, NEW_EMAIL), { code: 'OFFLINE' });
    assert.equal(await refreshEmail(uid), null);
    firebase.online = true;
    assert.equal(firebase.mails.length, 0);
    await on('hp'); // sesinya tetap berlaku
});

const myShare = () => Storage.getUsers().find(user => user.id === uid).share;
const publicShelf = async (id) => { const data = await readPublicShelf(id); return data && fromPublic(data); };

test('rak publik hanya berisi data yang memang dibagikan', async () => {
    Storage.saveUsers(Storage.getUsers().map(user => (user.id === uid ? { ...user, bio: 'rahasia-bio' } : user)));
    await setShare(uid, true);
    const share = myShare();
    localStorage.clear(); // pengunjung tanpa akun
    const { username, avatarDataUrl, games } = await publicShelf(share);
    assert.deepEqual([username, avatarDataUrl, games.map(item => item.title).sort()], ['budi', null, ['Game 1', 'Game 2']]);
    assert.deepEqual(Object.keys(games[0]).sort(), ['coverImage', 'rating', 'status', 'title']);
    const raw = JSON.stringify(firebase.docs.get(`projects/tes/databases/(default)/documents/shelves/${share}`).fields);
    assert.doesNotMatch(raw, /budi@|rahasia-bio|seru|12\.5|2026-|goals/);
});

test('koleksi buatan sendiri sampai ke perangkat lain, tetapi tidak ke rak publik', async () => {
    await setShare(uid, true);
    await on('laptop', () => edit(1, { tags: 'Main bareng, Pendek' }));
    await on('hp');
    assert.equal(game(1).tags, 'Main bareng, Pendek');
    assert.doesNotMatch((await readPublicShelf(myShare())).games, /bareng/);
    await on('hp', () => edit(1, { tags: '' }));
    await on('laptop');
    assert.equal(game(1).tags, '');
});

test('rak publik mengikuti perubahan dari semua perangkat', async () => {
    await setShare(uid, true);
    const share = myShare();
    await on('laptop', () => edit(1, { rating: 4, status: 'Completed' }));
    assert.equal(myShare(), share);
    const shared = (await publicShelf(share)).games.find(item => item.title === 'Game 1');
    assert.deepEqual([shared.rating, shared.status], [4, 'Completed']);
    await on('hp', () => Storage.deleteGameFromCollection(game(2).id));
    assert.equal((await publicShelf(share)).games.length, 1);
});

test('rak publik yang dimatikan langsung hilang, dan tautan berikutnya baru', async () => {
    await setShare(uid, true);
    const first = myShare();
    await on('laptop');
    await setShare(uid, false); // dimatikan dari perangkat lain
    assert.equal(await publicShelf(first), null);
    await on('hp');
    assert.equal(myShare(), undefined);
    assert.equal(hasPending(uid), false);
    await setShare(uid, true);
    assert.notEqual(myShare(), first);
    assert.equal((await publicShelf(myShare())).games.length, 2);
});

test('rak publik yang gagal diubah kembali seperti semula', async () => {
    firebase.online = false;
    await assert.rejects(setShare(uid, true), { code: 'OFFLINE' });
    assert.equal(myShare(), undefined);
    firebase.online = true;
    await setShare(uid, true);
    const share = myShare();
    firebase.online = false;
    await assert.rejects(setShare(uid, false), { code: 'OFFLINE' });
    assert.equal(myShare(), share);
    firebase.online = true;
    assert.notEqual(await publicShelf(share), null);
});

test('rak publik tetap ada setelah keluar, dan hilang bersama akunnya', async () => {
    await setShare(uid, true);
    const share = myShare();
    await logoutOnline(uid);
    assert.notEqual(await publicShelf(share), null);
    await loginOnline(EMAIL, PASSWORD);
    assert.equal(myShare(), share);
    await deleteOnline(Auth.getCurrentUser(), PASSWORD);
    assert.equal(await publicShelf(share), null);
});

test('rak publik besar dikirim utuh', async () => {
    await setShare(uid, true);
    await on('hp', () => Storage.saveCollections([...Storage.getCollections(),
        ...Array.from({ length: 900 }, (_, i) => ({ id: `b${i}`, userId: uid, rawgId: 1000 + i, title: `B${i}` }))]));
    assert.equal((await publicShelf(myShare())).games.length, 902);
});

test('isi rak publik yang tidak sah diganti nilai aman', () => {
    const shelf = fromPublic({ username: ' <b>x</b> ', avatar: 'https://jahat.example/a.png', games: JSON.stringify([
        { title: 'A', coverImage: 'https://jahat.example/lacak.png', status: 'Aneh', rating: 99 }, { title: '' }, null, 5]) });
    assert.deepEqual(shelf, { username: '<b>x</b>', avatarDataUrl: null, games: [{ title: 'A', coverImage: '', status: 'Wishlist', rating: 0 }] });
    assert.deepEqual(fromPublic({ games: 'rusak' }), { username: 'Tanpa nama', avatarDataUrl: null, games: [] });
});

const cloudGames = () => [...firebase.docs.keys()].filter(name => name.includes('/games/')).length;
const nothingLocal = () => {
    assert.deepEqual([shelf().length, getSession(), Auth.isLoggedIn(), getGoals(uid)], [0, null, false, {}]);
    assert.equal(Storage.getUsers().some(user => user.id === uid), false);
};

test('hapus akun membuang data online dan salinan di browser', async () => {
    await deleteOnline(Auth.getCurrentUser(), PASSWORD);
    nothingLocal();
    assert.equal(cloudGames(), 0);
    assert.doesNotMatch(JSON.stringify([...firebase.docs]), /budi|Game 1/);
    await assert.rejects(loginOnline(EMAIL, PASSWORD), { code: 'INVALID_LOGIN_CREDENTIALS' });
});

test('kata sandi salah tidak menghapus apa pun', async () => {
    await assert.rejects(deleteOnline(Auth.getCurrentUser(), 'salah123'), { code: 'INVALID_LOGIN_CREDENTIALS' });
    assert.deepEqual([shelf().length, cloudGames(), isOnlineUser(uid)], [2, 2, true]);
});

test('perangkat lain tidak mengunggah ulang rak akun yang dihapus', async () => {
    await deleteOnline(Auth.getCurrentUser(), PASSWORD);
    useDevice('laptop');
    add(3);
    await assert.rejects(sync(uid), { code: 'ACCOUNT_DELETED' });
    localStorage.setItem('gamevault_cloud', JSON.stringify({ ...getSession(), expiresAt: 0 }));
    await assert.rejects(sync(uid), { code: 'ACCOUNT_DELETED' }); // juga setelah tokennya habis
    await logoutOnline(uid);
    nothingLocal();
    assert.equal(cloudGames(), 0);
});

test('hapus akun menang walau perangkat lain sedang menyimpan', async () => {
    firebase.beforeCommit = async () => {
        await on('laptop', () => add(8));
        useDevice('hp');
    };
    await deleteOnline(Auth.getCurrentUser(), PASSWORD);
    assert.equal(cloudGames(), 0);
});

test('rak besar ikut terhapus seluruhnya', async () => {
    await on('hp', () => Storage.saveCollections([...Storage.getCollections(),
        ...Array.from({ length: 900 }, (_, i) => ({ id: `b${i}`, userId: uid, rawgId: 1000 + i, title: `B${i}` }))]));
    await deleteOnline(Auth.getCurrentUser(), PASSWORD);
    assert.equal(cloudGames(), 0);
});

test('penghapusan yang terputus bisa diulang atau akunnya dipakai lagi', async () => {
    const fetch = globalThis.fetch;
    const user = Auth.getCurrentUser();
    globalThis.fetch = (url, options) => (url.includes(':delete?') ? Promise.reject(new TypeError()) : fetch(url, options));
    await assert.rejects(deleteOnline(user, PASSWORD), { code: 'OFFLINE' });
    globalThis.fetch = fetch;
    useDevice('baru');
    localStorage.clear();
    await loginOnline(EMAIL, PASSWORD);
    await on('baru', () => add(5));
    assert.deepEqual([titles(), cloudGames()], [['Game 5'], 1]);
    await deleteOnline(user, PASSWORD);
    assert.equal(firebase.users.size, 0);
});

test('data orang lain ditolak', async () => {
    await assert.rejects(sync('uid99'), { code: 'PERMISSION_DENIED' });
});

test('aturan gabung satu data', () => {
    const base = { a: 1, b: 1 };
    assert.equal(merge(base, base, undefined), undefined);
    assert.equal(merge(base, undefined, base), undefined);
    assert.deepEqual(merge(base, { a: 2, b: 1 }, { a: 3, b: 4 }), { a: 2, b: 4 });
    assert.deepEqual(merge({ a: 1, b: 1 }, { b: 1 }, { a: 1, b: 2 }), { b: 2 }); // isian yang dihapus tetap terhapus
});

test('tanpa pengaturan Firebase, akun online mati', async () => {
    setConfig({});
    assert.equal(await isCloudReady(), false);
});
