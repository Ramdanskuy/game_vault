/* tests/firebase.js — tiruan Firebase di memori: hanya permintaan yang dipakai cloud.js, dengan aturan yang sama */

const PROJECT = 'projects/tes/databases/(default)/documents';

export function createFirebase() {
    const users = new Map(); // email → { uid, password, generation }
    const docs = new Map(); // nama dokumen → { fields, updateTime }
    let clock = 0;
    let created = 0;

    const reply = (body, status = 200) => ({ ok: status === 200, status, json: async () => body });
    const fail = (status, code) => reply({ error: { message: code, status: code } }, status);
    const now = () => new Date(Date.UTC(2026, 0, 1) + ++clock).toISOString();
    const tokenOf = (user) => `token-${user.uid}/${user.generation}`;
    const uidOf = (token) => token.split('/')[0].replace('token-', '');

    function login(email, user) {
        return reply({ localId: user.uid, email, idToken: tokenOf(user), refreshToken: `${user.uid}/${user.generation}`, expiresIn: '3600' });
    }

    function account(action, { email, password, idToken, requestType, newEmail }) {
        if (idToken) {
            const [oldEmail, owner] = [...users].find(([, item]) => item.uid === uidOf(idToken)) || [];
            if (!owner) return fail(400, 'USER_NOT_FOUND');
            if (idToken !== tokenOf(owner)) return fail(400, 'TOKEN_EXPIRED');
            if (action === 'lookup') return reply({ users: [{ localId: owner.uid, email: oldEmail }] });
            if (action === 'delete') users.delete(oldEmail);
            // Seperti Firebase, email yang sudah dipakai tidak diberitahukan; tautannya saja yang tidak dikirim
            if (requestType === 'VERIFY_AND_CHANGE_EMAIL' && !users.has(newEmail)) {
                firebase.mails.push({ to: newEmail, click() { users.delete(oldEmail); users.set(newEmail, owner); owner.generation++; } });
            }
            return reply({});
        }
        const user = users.get(email);
        if (action === 'signUp') {
            if (user) return fail(400, 'EMAIL_EXISTS');
            if (password.length < 6) return fail(400, 'WEAK_PASSWORD : Password should be at least 6 characters');
            users.set(email, { uid: `uid${++created}`, password, generation: 1 });
            return login(email, users.get(email));
        }
        if (action === 'sendOobCode') return reply({ email });
        return user?.password === password ? login(email, user) : fail(400, 'INVALID_LOGIN_CREDENTIALS');
    }

    function refresh(body) {
        const [uid, generation] = body.get('refresh_token').split('/');
        const user = [...users.values()].find(item => item.uid === uid);
        if (!user) return fail(400, 'USER_NOT_FOUND');
        if (user.generation !== Number(generation)) return fail(400, 'TOKEN_EXPIRED');
        return reply({ id_token: tokenOf(user), refresh_token: `${uid}/${generation}`, expires_in: '3600' });
    }

    /** Sama dengan firestore.rules: data sendiri, atau rak publik milik sendiri */
    function mayWrite(uid, { update, delete: removed }) {
        const [type, id] = (removed || update.name).slice(PROJECT.length + 1).split('/');
        if (type === 'users') return id === uid;
        const old = docs.get(`${PROJECT}/shelves/${id}`);
        if (!uid || (old && old.fields.owner.stringValue !== uid)) return false;
        return Boolean(removed) || (update.fields.owner.stringValue === uid
            && Object.keys(update.fields).every(key => ['owner', 'username', 'avatar', 'games'].includes(key)));
    }

    function commit({ writes }) {
        for (const { update, currentDocument } of writes) {
            const old = docs.get(update?.name);
            if (currentDocument?.exists === false && old) return fail(409, 'ALREADY_EXISTS');
            if (currentDocument?.updateTime && old?.updateTime !== currentDocument.updateTime) return fail(400, 'FAILED_PRECONDITION');
        }
        const updateTime = now();
        for (const write of writes) {
            if (write.delete) docs.delete(write.delete);
            else docs.set(write.update.name, { fields: structuredClone(write.update.fields), updateTime });
        }
        return reply({ writeResults: writes.map(() => ({ updateTime })), commitTime: updateTime });
    }

    function database(url, { headers = {}, body }) {
        const path = decodeURIComponent(url.pathname).replace('/v1/', '');
        const uid = headers.Authorization && uidOf(headers.Authorization.replace('Bearer ', ''));
        const isAllowed = path.endsWith(':commit') ? JSON.parse(body).writes.every(write => mayWrite(uid, write))
            : /\/shelves\/[^/]+$/.test(path) || (uid && path.split('/')[6] === uid);
        if (!isAllowed) return fail(403, 'PERMISSION_DENIED');

        if (path.endsWith(':commit')) return commit(JSON.parse(body));
        if (!path.endsWith('/games')) return docs.has(path) ? reply({ name: path, ...docs.get(path) }) : fail(404, 'NOT_FOUND');
        firebase.lists++;
        const all = [...docs].filter(([name]) => name.startsWith(`${path}/`)).map(([name, doc]) => ({ name, ...doc }));
        const size = Number(url.searchParams.get('pageSize'));
        const start = Number(url.searchParams.get('pageToken'));
        return reply({ documents: all.slice(start, start + size), ...(all.length > start + size && { nextPageToken: String(start + size) }) });
    }

    const firebase = {
        online: true,
        lists: 0, // berapa kali seluruh rak dibaca
        beforeCommit: null, // dipanggil sekali, untuk meniru perangkat lain yang menyimpan lebih dulu
        mails: [], // tautan ganti email yang terkirim; click() meniru pengguna yang mengekliknya
        users,
        docs,
        async fetch(address, options = {}) {
            if (!firebase.online) throw new TypeError('Failed to fetch');
            const url = new URL(address);
            if (url.pathname.endsWith(':commit') && firebase.beforeCommit) {
                const callback = firebase.beforeCommit;
                firebase.beforeCommit = null;
                await callback();
            }
            if (url.hostname.startsWith('identitytoolkit')) return account(url.pathname.split(':')[1], JSON.parse(options.body));
            if (url.hostname.startsWith('securetoken')) return refresh(options.body);
            return database(url, options);
        }
    };
    return firebase;
}
