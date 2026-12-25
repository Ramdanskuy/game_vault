/* assets/js/account.js — akun online: daftar, masuk, pindah dari akun lokal, ganti email, rak publik, keluar, hapus, dan sinkronisasi otomatis */
import { Auth } from './auth.js';
import { newGamesOnly } from './backup.js';
import { clearSession, CloudError, deleteUser, fetchEmail, getSession, sendEmailChange, signIn, signUp } from './cloud.js';
import { newShareId } from './share.js';
import { Storage, watchStorage } from './storage.js';
import { erase, hasPending, profileOf, saveBase, sync } from './sync.js';
import { Toast } from './components/toast.js';

const SYNC_DELAY = 500;

export const isOnlineUser = (userId) => getSession()?.uid === userId;

const newUser = (id, email, username) => ({
    id, username, email: email.trim().toLowerCase(), bio: '', avatarDataUrl: null, joinDate: new Date().toISOString()
});

/** Hapus akun beserta raknya dari browser ini */
export function forget(userId) {
    Storage.saveUsers(Storage.getUsers().filter(user => user.id !== userId));
    Storage.saveCollections(Storage.getCollections().filter(game => game.userId !== userId));
    Storage.deleteSettings(userId);
    saveBase(userId, null);
}

const saveEmail = (uid, email) => Storage.saveUsers(Storage.getUsers().map(user => (user.id === uid ? { ...user, email } : user)));

/** Akun sudah jadi walau kiriman pertama gagal; sisanya dikirim dari halaman berikutnya */
const firstSync = (uid) => sync(uid, true).catch(console.error);

export async function registerOnline(username, email, password) {
    const uid = await signUp(email, password);
    const user = newUser(uid, email, username.trim());
    Storage.addUser(user);
    Auth.startSession(user);
    await firstSync(uid);
}

export async function loginOnline(email, password) {
    const uid = await signIn(email, password);
    const known = Storage.getUsers().some(user => user.id === uid);
    if (known) {
        saveEmail(uid, email.trim().toLowerCase()); // bisa sudah diganti sejak terakhir masuk di sini
    } else {
        // Isi sementara dicatat sebagai dasar, supaya profil dari database yang dipakai
        const user = newUser(uid, email, email.trim().split('@')[0]);
        Storage.addUser(user);
        saveBase(uid, { version: null, profile: profileOf(user), goals: {}, games: {} });
    }
    try {
        await sync(uid, true);
    } catch (error) {
        if (!known) {
            forget(uid);
            clearSession();
            throw error instanceof CloudError ? error : new Error('Penyimpanan browser penuh atau diblokir.', { cause: error });
        }
        console.error(error); // rak yang tersimpan di sini masih bisa dipakai
    }
    Auth.startSession(Storage.getUsers().find(user => user.id === uid));
}

/** Pindahkan akun lokal beserta raknya. Bila emailnya sudah punya akun online, raknya digabung. */
export async function moveOnline(user, password) {
    let uid;
    try {
        uid = await signUp(user.email, password);
    } catch (error) {
        if (error.code !== 'EMAIL_EXISTS') throw error;
        uid = await signIn(user.email, password);
    }
    const { password: localPassword, ...profile } = user;
    const moved = newGamesOnly(Storage.getUserCollection(user.id), Storage.getUserCollection(uid)).map(game => ({ ...game, userId: uid }));
    Storage.saveCollections([...Storage.getCollections().filter(game => game.userId !== user.id), ...moved]);
    Storage.saveSettings(uid, Storage.getSettings(user.id));
    Storage.deleteSettings(user.id);
    Storage.saveUsers([...Storage.getUsers().filter(item => ![user.id, uid].includes(item.id)), { ...profile, id: uid }]);
    Auth.startSession({ ...profile, id: uid });
    await firstSync(uid);
}

/** Emailnya baru berganti setelah tautan di email baru diklik; semua perangkat lalu harus masuk lagi */
export async function changeEmail(user, password, newEmail) {
    await signIn(user.email, password);
    await sendEmailChange(newEmail);
}

/** Cocokkan email di browser ini dengan Firebase. Mengembalikan email yang baru, atau null bila tidak berganti. */
export async function refreshEmail(uid) {
    let email;
    try {
        email = await fetchEmail();
    } catch (error) {
        console.error(error);
        if (['SESSION_ENDED', 'ACCOUNT_DELETED'].includes(error.code)) await syncNow(uid); // ditangani di sana
        return null;
    }
    const user = Storage.getUsers().find(item => item.id === uid);
    if (!user || user.email === email) return null;
    saveEmail(uid, email);
    Auth.startSession({ ...user, email });
    return email;
}

/**
 * Nyalakan atau matikan rak publik. Tautannya selalu baru setiap dinyalakan. Bila gagal, dikembalikan seperti
 * semula, supaya pengguna tidak mengira raknya sudah tertutup padahal masih bisa dibuka orang.
 */
export async function setShare(uid, isOn) {
    const save = (share) => Storage.saveUsers(Storage.getUsers().map(user => (user.id === uid ? { ...user, share } : user)));
    const before = Storage.getUsers().find(user => user.id === uid).share;
    save(isOn ? newShareId() : undefined);
    try {
        await sync(uid);
    } catch (error) {
        save(before);
        throw error;
    }
}

/** Salinan di browser ini dihapus, kecuali masih ada perubahan yang belum sampai ke database */
export async function logoutOnline(uid) {
    const error = await sync(uid).then(() => null, reason => reason);
    if (error) console.error(error);
    if (error?.code === 'ACCOUNT_DELETED' || !hasPending(uid)) forget(uid);
    clearSession();
    Auth.logout();
}

/**
 * Hapus akun online untuk selamanya. Datanya dulu, baru akunnya, karena tanpa akun data tidak bisa
 * dibuka lagi. Perangkat lain keluar sendiri pada sinkronisasi berikutnya.
 */
export async function deleteOnline(user, password) {
    const uid = await signIn(user.email, password);
    await erase(uid);
    await deleteUser();
    forget(uid);
    clearSession();
    Auth.logout();
}

/* --- Sinkronisasi otomatis --- */

let status = { state: 'busy', message: '', code: null };
export const syncStatus = () => status;

function setStatus(state, message = '', code = null) {
    status = { state, message, code };
    document.dispatchEvent(new CustomEvent('syncchange'));
}

/** Mengembalikan true bila berhasil */
export async function syncNow(uid) {
    setStatus('busy');
    try {
        const changed = await sync(uid);
        setStatus('ok');
        if (changed) showChanges();
        return true;
    } catch (error) {
        console.error(error);
        if (error.code === 'ACCOUNT_DELETED') {
            forget(uid);
            clearSession();
            Auth.logout();
            window.location.href = 'login.html';
            return false;
        }
        if (error.code === 'OFFLINE') setStatus('error', 'Tidak ada sambungan. Perubahan dikirim setelah tersambung lagi.');
        else setStatus('error', error instanceof CloudError ? error.message : 'Penyimpanan browser penuh. Rak belum bisa disamakan.', error.code);
        return false;
    }
}

/** Halaman dimuat ulang untuk menampilkan isi baru, kecuali pengguna sedang mengisi sesuatu */
function showChanges() {
    if (document.querySelector('dialog[open]') || document.activeElement?.matches('input, textarea, select')) {
        Toast.info('Rak berubah di perangkat lain. Muat ulang halaman untuk melihatnya.', 8000);
    } else {
        window.location.reload();
    }
}

export function startSync(uid) {
    let timer;
    const later = () => {
        clearTimeout(timer);
        timer = setTimeout(() => syncNow(uid), SYNC_DELAY);
    };
    watchStorage(later);
    window.addEventListener('online', later);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
    syncNow(uid);
}
