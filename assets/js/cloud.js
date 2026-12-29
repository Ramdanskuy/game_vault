/* assets/js/cloud.js — satu-satunya pintu ke Firebase (akun dan database Firestore), lewat REST tanpa pustaka */

const AUTH_URL = 'https://identitytoolkit.googleapis.com/v1/accounts';
const TOKEN_URL = 'https://securetoken.googleapis.com/v1/token';
const DB_URL = 'https://firestore.googleapis.com/v1';
const SESSION_KEY = 'gamevault_cloud';
const TIMEOUT = 20000;

const WRONG_LOGIN = 'Email atau kata sandi salah.';
const MESSAGES = {
    OFFLINE: 'Tidak bisa terhubung. Periksa internet, lalu coba lagi.',
    SESSION_ENDED: 'Sesi berakhir karena email atau kata sandi diganti. Keluar, lalu masuk lagi.',
    ACCOUNT_DELETED: 'Akun ini sudah dihapus.',
    EMAIL_EXISTS: 'Email ini sudah terdaftar.',
    INVALID_EMAIL: 'Masukkan alamat email yang valid.',
    INVALID_NEW_EMAIL: 'Masukkan alamat email yang valid.',
    INVALID_LOGIN_CREDENTIALS: WRONG_LOGIN,
    EMAIL_NOT_FOUND: WRONG_LOGIN,
    INVALID_PASSWORD: WRONG_LOGIN,
    USER_DISABLED: 'Akun ini dinonaktifkan.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.',
    WEAK_PASSWORD: 'Kata sandi terlalu lemah. Pakai minimal 6 karakter.',
    RESOURCE_EXHAUSTED: 'Jatah harian database habis. Perubahan disimpan online besok.'
};
const ENDED = ['TOKEN_EXPIRED', 'USER_DISABLED', 'INVALID_REFRESH_TOKEN'];
const REJECTED = [...ENDED, 'INVALID_ID_TOKEN', 'USER_NOT_FOUND', 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN'];
const CONFLICTS = ['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'];

/** message sudah siap ditampilkan ke pengguna; code dipakai kode program */
export class CloudError extends Error {
    constructor(code) {
        super(MESSAGES[code] || `Layanan akun online sedang bermasalah (${code}).`);
        this.code = code;
    }
}

let config = null;

/** Diimpor saat dibutuhkan, supaya aplikasi tetap jalan tanpa config.js */
async function getConfig() {
    config ??= await import('./config.js').catch(() => ({}));
    return config;
}

/** Dipakai tes, supaya tidak bergantung pada config.js */
export function setConfig(value) {
    config = value;
}

/** false bila Firebase belum diatur; aplikasi lalu hanya memakai LocalStorage */
export async function isCloudReady() {
    const { FIREBASE_API_KEY, FIREBASE_PROJECT_ID } = await getConfig();
    return Boolean(FIREBASE_API_KEY && FIREBASE_PROJECT_ID);
}

async function request(url, options) {
    let response;
    let data;
    try {
        response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT) });
        data = await response.json();
    } catch (error) {
        throw new CloudError('OFFLINE');
    }
    if (response.ok) return data;
    // Akun: message = "WEAK_PASSWORD : ..."; database: status = "FAILED_PRECONDITION"
    const { message = '', status = '' } = data.error || {};
    const code = url.startsWith(DB_URL) ? status : message.split(/[ :]/)[0];
    throw new CloudError(CONFLICTS.includes(code) ? 'CONFLICT' : code || response.status);
}

const postJson = (url, body, headers = {}) => request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body)
});

/* --- Akun --- */

/** { uid, refreshToken, idToken, expiresAt } atau null. Kata sandi tidak pernah disimpan. */
export const getSession = () => JSON.parse(localStorage.getItem(SESSION_KEY));

const saveSession = (session) => localStorage.setItem(SESSION_KEY, JSON.stringify(session));

export function clearSession() {
    localStorage.removeItem(SESSION_KEY);
}

async function openSession(action, email, password) {
    const { FIREBASE_API_KEY } = await getConfig();
    const data = await postJson(`${AUTH_URL}:${action}?key=${FIREBASE_API_KEY}`,
        { email: email.trim().toLowerCase(), password, returnSecureToken: true });
    saveSession({
        uid: data.localId,
        refreshToken: data.refreshToken,
        idToken: data.idToken,
        expiresAt: Date.now() + data.expiresIn * 1000
    });
    return data.localId;
}

/** Keduanya mengembalikan uid */
export const signUp = (email, password) => openSession('signUp', email, password);
export const signIn = (email, password) => openSession('signInWithPassword', email, password);

export async function sendPasswordReset(email) {
    const { FIREBASE_API_KEY } = await getConfig();
    try {
        await postJson(`${AUTH_URL}:sendOobCode?key=${FIREBASE_API_KEY}`,
            { requestType: 'PASSWORD_RESET', email: email.trim().toLowerCase() }, { 'X-Firebase-Locale': 'id' });
    } catch (error) {
        if (error.code !== 'EMAIL_NOT_FOUND') throw error; // jangan bocorkan email mana yang terdaftar
    }
}

/** idToken hanya berlaku satu jam, jadi diperbarui sendiri memakai refreshToken */
export async function getToken() {
    const session = getSession();
    if (!session) throw new CloudError('SESSION_ENDED');
    if (session.expiresAt > Date.now() + 60000) return session.idToken;

    const { FIREBASE_API_KEY } = await getConfig();
    try {
        const data = await request(`${TOKEN_URL}?key=${FIREBASE_API_KEY}`, {
            method: 'POST',
            body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: session.refreshToken })
        });
        saveSession({
            ...session,
            refreshToken: data.refresh_token,
            idToken: data.id_token,
            expiresAt: Date.now() + data.expires_in * 1000
        });
        return data.id_token;
    } catch (error) {
        if (error.code === 'USER_NOT_FOUND') throw new CloudError('ACCOUNT_DELETED');
        throw ENDED.includes(error.code) ? new CloudError('SESSION_ENDED') : error;
    }
}

/** Kirim tautan ke email baru. Emailnya baru berganti setelah tautan itu diklik. */
export async function sendEmailChange(newEmail) {
    const { FIREBASE_API_KEY } = await getConfig();
    await postJson(`${AUTH_URL}:sendOobCode?key=${FIREBASE_API_KEY}`,
        { requestType: 'VERIFY_AND_CHANGE_EMAIL', idToken: await getToken(), newEmail: newEmail.trim().toLowerCase() }, { 'X-Firebase-Locale': 'id' });
}

/** Email akun ini menurut Firebase */
export async function fetchEmail() {
    const { FIREBASE_API_KEY } = await getConfig();
    const lookup = async () => {
        const { users } = await postJson(`${AUTH_URL}:lookup?key=${FIREBASE_API_KEY}`, { idToken: await getToken() });
        return users[0].email;
    };
    try {
        return await lookup();
    } catch (error) {
        if (!REJECTED.includes(error.code)) throw error;
        // Database masih menerima idToken lama sampai satu jam. Dengan ditandai habis, getToken meminta
        // yang baru, dan dari situ ketahuan apakah sesinya memang berakhir.
        saveSession({ ...getSession(), expiresAt: 0 });
        return lookup();
    }
}

/** Hapus akunnya saja. Firebase menolak bila pengguna tidak baru saja memasukkan kata sandi. */
export async function deleteUser() {
    const { FIREBASE_API_KEY } = await getConfig();
    await postJson(`${AUTH_URL}:delete?key=${FIREBASE_API_KEY}`, { idToken: await getToken() });
}

/* --- Database ---
   users/{uid}               profil, target, dan "rev" yang berganti setiap ada perubahan
                             (setelah akun dihapus hanya tersisa "deleted", supaya perangkat lain ikut keluar)
   users/{uid}/games/{key}   satu dokumen per game
   shelves/{share}           rak publik, bisa dibuka tanpa masuk; isinya diatur share.js */

function encode(value) {
    if (value === null) return { nullValue: null };
    if (typeof value === 'string') return { stringValue: value };
    if (typeof value === 'boolean') return { booleanValue: value };
    if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
    return { mapValue: { fields: encodeFields(value) } };
}

const encodeFields = (object) => Object.fromEntries(Object.entries(object).map(([key, value]) => [key, encode(value)]));

function decode(value) {
    if ('mapValue' in value) return decodeFields(value.mapValue.fields);
    if ('integerValue' in value) return Number(value.integerValue);
    return Object.values(value)[0];
}

const decodeFields = (fields = {}) => Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decode(value)]));

async function openDatabase(uid) {
    const { FIREBASE_PROJECT_ID } = await getConfig();
    const documents = `projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents`;
    return { documents, userPath: `${documents}/users/${uid}`, headers: { Authorization: `Bearer ${await getToken()}` } };
}

/**
 * Isi rak di database, atau null bila akun ini belum pernah menyimpan apa pun.
 * Bila belum berubah sejak knownVersion, games = null, jadi cukup satu dokumen yang dibaca.
 */
export async function readShelf(uid, knownVersion) {
    const { userPath, headers } = await openDatabase(uid);
    let user;
    try {
        user = await request(`${DB_URL}/${userPath}`, { headers });
    } catch (error) {
        if (error.code === 'NOT_FOUND') return null;
        throw error;
    }
    const { profile = {}, goals = {}, deleted = false } = decodeFields(user.fields);
    const shelf = { version: user.updateTime, profile, goals, deleted, games: null };
    if (shelf.version === knownVersion) return shelf;

    shelf.games = {};
    let pageToken = '';
    do {
        const page = await request(`${DB_URL}/${userPath}/games?${new URLSearchParams({ pageSize: 300, pageToken })}`, { headers });
        for (const { name, fields } of page.documents || []) shelf.games[name.split('/').pop()] = decodeFields(fields);
        pageToken = page.nextPageToken || '';
    } while (pageToken);
    return shelf;
}

/**
 * Simpan perubahan sekaligus: semuanya masuk atau tidak sama sekali. Ditolak dengan kode CONFLICT bila
 * perangkat lain sudah menyimpan sesuatu setelah version. games = { key: game, atau null untuk dihapus };
 * shares = { kode: isi rak publik, atau null untuk dihapus }; sisanya (profile dan goals, atau deleted)
 * menjadi isi dokumen pengguna.
 * Mengembalikan version yang baru.
 */
export async function writeShelf(uid, version, { games, shares = {}, ...user }) {
    const { documents, userPath, headers } = await openDatabase(uid);
    const writes = Object.entries(games).map(([key, game]) => {
        const name = `${userPath}/games/${key}`;
        return game ? { update: { name, fields: encodeFields(game) } } : { delete: name };
    });
    for (const [id, shelf] of Object.entries(shares)) {
        const name = `${documents}/shelves/${id}`;
        writes.push(shelf ? { update: { name, fields: encodeFields({ ...shelf, owner: uid }) } } : { delete: name });
    }
    writes.push({
        update: { name: userPath, fields: encodeFields({ ...user, rev: crypto.randomUUID() }) },
        currentDocument: version ? { updateTime: version } : { exists: false }
    });
    const { writeResults } = await postJson(`${DB_URL}/${documents}:commit`, { writes }, headers);
    return writeResults.at(-1).updateTime;
}

/** Isi rak publik, atau null bila tautannya salah atau sudah dimatikan. Tidak perlu masuk. */
export async function readPublicShelf(id) {
    const { FIREBASE_PROJECT_ID } = await getConfig();
    try {
        const { fields } = await request(`${DB_URL}/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/shelves/${id}`);
        return decodeFields(fields);
    } catch (error) {
        if (error.code === 'NOT_FOUND') return null;
        throw error;
    }
}
