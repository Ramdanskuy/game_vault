/* assets/js/modules/profile.js */
import { Auth } from '../auth.js';
import { changeEmail, deleteOnline, forget, isOnlineUser, logoutOnline, moveOnline, refreshEmail, setShare, syncNow, syncStatus } from '../account.js';
import { isCloudReady, sendPasswordReset } from '../cloud.js';
import { shareUrl } from '../share.js';
import { DEMO_USER, Storage } from '../storage.js';
import { Theme } from '../theme.js';
import { Validation } from '../validation.js';
import { createBackup, newGamesOnly, readBackup } from '../backup.js';
import { getGoals, saveGoals } from '../goal.js';
import { today } from '../playlog.js';
import { install, isAppleMobile, isInstalled, onInstallable } from '../pwa.js';
import { avatar, Navbar } from '../components/navbar.js';
import { Modal } from '../components/modal.js';
import { SteamImport } from '../components/steamImport.js';
import { Toast } from '../components/toast.js';
import { clearFieldErrors, esc, formatDate, setFieldError, setupForm } from '../ui.js';

const AVATAR_SIZE = 256;

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const byId = (id) => document.getElementById(id);
    const form = byId('profile-form');
    const username = byId('edit-username');
    const email = byId('edit-email');
    const bio = byId('edit-bio');
    const password = byId('edit-password');
    const confirm = byId('edit-confirm');
    const fileInput = byId('avatar-file');
    const importInput = byId('import-file');
    const themeToggle = byId('theme-toggle');

    const online = isOnlineUser(currentUser.id);

    const getUser = () => Storage.getUsers().find(user => user.id === currentUser.id) || currentUser;

    renderProfile();
    fillForm();

    function renderProfile() {
        const user = getUser();
        const games = Storage.getUserCollection(currentUser.id);
        const count = (test) => games.filter(test).length;

        byId('profile-avatar').innerHTML = avatar(user);
        byId('profile-name').textContent = user.username;
        byId('profile-bio').textContent = user.bio || '';
        byId('profile-joined').textContent = user.joinDate ? `Bergabung ${formatDate(user.joinDate)}` : '';
        byId('profile-counts').textContent =
            `${games.length} game di rak, ${count(game => game.status === 'Completed')} tamat, ${count(game => game.favorite)} favorit`;
        byId('clear-info').textContent = games.length
            ? `${games.length} game beserta rating dan catatannya akan dihapus permanen${online ? ' dari semua perangkat' : ''}.`
            : 'Rak sudah kosong.';
        byId('btn-clear').disabled = games.length === 0;
        byId('btn-export').disabled = games.length === 0;
    }

    function fillForm() {
        const user = getUser();
        username.value = user.username;
        email.value = user.email;
        bio.value = user.bio || '';
        password.value = '';
        confirm.value = '';
        byId('confirm-field').hidden = true;
    }

    /** Simpan perubahan ke data pengguna. Mengembalikan false bila penyimpanan browser penuh. */
    function saveUser(changes) {
        const users = Storage.getUsers();
        const user = users.find(item => item.id === currentUser.id);
        if (!user) {
            Toast.error('Akun tidak ditemukan. Silakan masuk lagi.');
            return false;
        }
        Object.assign(user, changes);
        try {
            Storage.saveUsers(users);
        } catch (error) {
            console.error(error);
            Toast.error('Penyimpanan browser penuh. Perubahan belum tersimpan.');
            return false;
        }
        Storage.setCurrentUser({ id: user.id, username: user.username, email: user.email });
        Navbar.render(user);
        renderProfile();
        return true;
    }

    password.addEventListener('input', () => {
        byId('confirm-field').hidden = !password.value;
        if (!password.value) confirm.value = '';
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        clearFieldErrors(form);

        const newEmail = email.value.trim().toLowerCase();
        const errors = [
            [username, Validation.validateUsername(username.value)]
        ];
        if (!online) {
            errors.push([email, Validation.validateEmail(newEmail)
                || (Validation.checkEmailExists(newEmail, currentUser.id) && 'Email ini sudah dipakai akun lain.')]);
        }
        if (password.value) {
            errors.push([password, Validation.validatePassword(password.value)]);
            errors.push([confirm, Validation.validateConfirmPassword(password.value, confirm.value)]);
        }

        const invalid = errors.filter(([, message]) => message);
        invalid.forEach(([input, message]) => setFieldError(input, message));
        if (invalid.length) {
            invalid[0][0].focus();
            return;
        }

        const changes = { username: username.value.trim(), bio: bio.value.trim() };
        if (!online) changes.email = newEmail;
        if (password.value) changes.password = password.value;
        if (saveUser(changes)) {
            fillForm();
            Toast.success('Data akun disimpan.');
        }
    });

    // Foto dikecilkan dulu supaya tidak menghabiskan kuota LocalStorage
    byId('btn-avatar').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        fileInput.value = '';
        if (!file) return;
        try {
            const bitmap = await createImageBitmap(file);
            const side = Math.min(bitmap.width, bitmap.height);
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = AVATAR_SIZE;
            canvas.getContext('2d').drawImage(bitmap,
                (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
            if (saveUser({ avatarDataUrl: canvas.toDataURL('image/webp', 0.85) })) Toast.success('Foto profil diganti.');
        } catch (error) {
            console.error(error);
            Toast.error('File itu tidak bisa dibaca sebagai gambar. Coba JPG atau PNG.');
        }
    });

    const syncTheme = () => { themeToggle.checked = Theme.current() === 'dark'; };
    syncTheme();
    document.addEventListener('themechange', syncTheme);
    themeToggle.addEventListener('change', () => Theme.toggleTheme(currentUser.id));

    onInstallable(() => { byId('install-row').hidden = false; });
    byId('btn-install').addEventListener('click', async () => {
        byId('install-row').hidden = true;
        if (await install()) Toast.success('GameVault dipasang di perangkat ini.');
    });
    if (isAppleMobile() && !isInstalled()) {
        byId('install-info').textContent = 'Di Safari, buka menu Bagikan lalu pilih Tambah ke Layar Utama. '
            + (online ? 'Setelah itu masuk lagi di aplikasinya.' : 'Akun dan rak di aplikasi terpisah dari Safari, jadi ekspor koleksi dulu dan impor lagi di sana.');
        byId('btn-install').hidden = true;
        byId('install-row').hidden = false;
    }

    byId('btn-export').addEventListener('click', () => {
        const games = Storage.getUserCollection(currentUser.id);
        const url = URL.createObjectURL(new Blob([createBackup(games, getGoals(currentUser.id))], { type: 'application/json' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `gamevault-${today()}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        Toast.success(`Cadangan berisi ${games.length} game dibuat.`);
    });

    byId('btn-steam').addEventListener('click', () => SteamImport.open(currentUser.id, renderProfile));

    byId('btn-import').addEventListener('click', () => importInput.click());
    importInput.addEventListener('change', async () => {
        const file = importInput.files[0];
        importInput.value = '';
        if (!file) return;

        let backup;
        try {
            backup = readBackup(await file.text());
        } catch (error) {
            console.error(error);
            Toast.error('File itu bukan cadangan GameVault yang bisa dibaca.');
            return;
        }

        const added = newGamesOnly(backup.games, Storage.getUserCollection(currentUser.id));
        const owned = backup.games.length - added.length;
        // Target yang sudah dipasang di sini tidak ditimpa
        const goals = getGoals(currentUser.id);
        const newYears = Object.keys(backup.goals).filter(year => !goals[year]);
        const addedText = [
            added.length && `${added.length} game`,
            newYears.length && `target ${newYears.join(', ')}`
        ].filter(Boolean).join(' dan ');
        const skipped = [
            owned && `${owned} game sudah ada di rak dan tidak diubah.`,
            backup.invalid && `${backup.invalid} data rusak dilewati.`
        ].filter(Boolean).join(' ');
        if (!addedText) {
            Toast.info(`Tidak ada yang baru untuk ditambahkan. ${skipped}`);
            return;
        }

        Modal.confirm({
            title: 'Impor koleksi?',
            message: `Yang akan ditambahkan: ${addedText}. ${skipped}`.trim(),
            confirmText: 'Tambahkan',
            onConfirm: () => {
                try {
                    Storage.saveCollections([...Storage.getCollections(), ...added.map((game, index) => ({
                        id: `game-${Date.now()}-${index}`,
                        userId: currentUser.id,
                        ...game
                    }))]);
                    if (newYears.length) saveGoals(currentUser.id, { ...backup.goals, ...goals });
                } catch (error) {
                    console.error(error);
                    Toast.error('Penyimpanan browser penuh. Koleksi belum diimpor.');
                    return;
                }
                Toast.success(`Berhasil ditambahkan: ${addedText}.`);
                renderProfile();
            }
        });
    });

    if (online) setupOnline();
    else if (currentUser.id !== DEMO_USER.id) isCloudReady().then(ready => { byId('move-row').hidden = !ready; });

    function setupOnline() {
        for (const id of ['sync-row', 'share-row', 'email-row', 'reset-row', 'edit-email-hint']) byId(id).hidden = false;
        byId('password-field').hidden = true;
        email.disabled = true;
        byId('delete-info').textContent = 'Akun dan seluruh isi raknya dihapus permanen dari semua perangkat.';
        byId('logout-info').textContent = 'Rak tetap tersimpan online. Salinan di browser ini dihapus.';

        const paintSync = () => {
            const { state, message } = syncStatus();
            byId('sync-info').textContent = { ok: 'Semua perubahan sudah tersimpan online.', busy: 'Menyamakan rak...', error: message }[state];
            byId('btn-sync').disabled = state === 'busy';
        };
        paintSync();
        document.addEventListener('syncchange', paintSync);
        byId('btn-sync').addEventListener('click', () => syncNow(currentUser.id));

        const paintShare = () => {
            const { share } = getUser();
            byId('share-info').textContent = share
                ? 'Aktif. Siapa pun yang punya tautannya bisa melihat rak ini tanpa masuk.'
                : 'Bagikan rak lewat tautan yang bisa dibuka tanpa akun.';
            byId('btn-share').hidden = Boolean(share);
            for (const id of ['share-link', 'btn-share-copy', 'btn-share-off']) byId(id).hidden = !share;
            if (share) byId('share-link').href = shareUrl(share);
        };
        paintShare();

        const switchShare = async (button, isOn, message) => {
            button.disabled = true;
            try {
                await setShare(currentUser.id, isOn);
                Toast.success(message);
            } catch (error) {
                console.error(error);
                Toast.error(isOn ? error.message : `Rak publik belum dimatikan. ${error.message}`, 8000);
            }
            button.disabled = false;
            paintShare();
            byId(getUser().share ? 'btn-share-copy' : 'btn-share').focus();
        };
        byId('btn-share').addEventListener('click', (e) => Modal.confirm({
            title: 'Buat rak publik?',
            message: 'Yang bisa dilihat orang: nama, foto, serta semua game di rak dengan status dan ratingnya. Email, bio, catatan, koleksi, jam main, dan target tidak ikut. Isinya mengikuti rakmu, dan bisa dimatikan kapan saja.',
            confirmText: 'Buat tautan',
            onConfirm: () => switchShare(e.target, true, 'Rak publik aktif. Salin tautannya untuk dibagikan.')
        }));
        byId('btn-share-off').addEventListener('click', (e) => Modal.confirm({
            title: 'Matikan rak publik?',
            message: 'Tautan yang sudah dibagikan tidak bisa dibuka lagi. Kalau nanti dinyalakan lagi, tautannya baru.',
            confirmText: 'Matikan',
            isDanger: true,
            onConfirm: () => switchShare(e.target, false, 'Rak publik sudah dimatikan.')
        }));
        byId('btn-share-copy').addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(byId('share-link').href);
                Toast.success('Tautan rak publik disalin.');
            } catch (error) {
                console.error(error);
                Toast.error('Tautan tidak bisa disalin otomatis. Buka raknya, lalu salin alamatnya.');
            }
        });

        // Tautan di email biasanya dibuka di tab lain, jadi diperiksa lagi saat kembali ke halaman ini
        const checkEmail = async () => {
            const changed = await refreshEmail(currentUser.id);
            if (!changed) return;
            currentUser.email = changed;
            email.value = changed;
            byId('email-info').textContent = 'Tautan konfirmasi dikirim ke email yang baru.';
            Toast.success(`Email akun sudah diganti ke ${changed}.`, 8000);
        };
        checkEmail();
        document.addEventListener('visibilitychange', () => { if (!document.hidden) checkEmail(); });

        byId('btn-email').addEventListener('click', () => askPassword({
            title: 'Ganti email?',
            message: `Email sekarang ${currentUser.email}. Setelah tautan di email baru diklik, masuk lagi di semua perangkat dengan email itu. Kata sandi dan isi rak tidak berubah.`,
            withEmail: true,
            submitText: 'Kirim tautan',
            onSubmit: async (value, newEmail) => {
                await changeEmail(currentUser, value, newEmail);
                byId('email-info').textContent = `Tautan dikirim ke ${newEmail}. Kalau tidak sampai, periksa folder spam dan pastikan email itu belum dipakai akun lain.`;
                Toast.success(`Tautan dikirim ke ${newEmail}.`, 8000);
            }
        }));

        byId('btn-reset').addEventListener('click', async (e) => {
            e.target.disabled = true;
            try {
                await sendPasswordReset(currentUser.email);
                Toast.success(`Tautan dikirim ke ${currentUser.email}. Periksa juga folder spam.`, 8000);
            } catch (error) {
                Toast.error(error.message);
            }
            e.target.disabled = false;
        });
    }

    const needPassword = (value) => (value ? null : 'Kata sandi diperlukan.');

    function checkNewEmail(value) {
        return Validation.validateEmail(value) || (value === currentUser.email ? 'Ini sudah email akunmu.' : null);
    }

    /**
     * Dialog dengan isian kata sandi, dan email baru bila withEmail. Dialog ditutup setelah onSubmit(password, email)
     * selesai. onSubmit boleh melempar error; pesannya tampil di bawah isian.
     */
    function askPassword({ title, message, withEmail = false, label = 'Kata sandi', autocomplete = 'current-password', submitText, isDanger = false, validate = needPassword, onSubmit }) {
        const dialog = Modal.open({
            title,
            body: `<form novalidate>
                <div class="dialog-body">
                    <p>${esc(message)}</p>
                    ${withEmail ? `<div class="field dialog-field">
                        <label for="dialog-email">Email baru</label>
                        <input type="email" id="dialog-email" autocomplete="email" aria-describedby="dialog-email-error">
                        <p class="field-error" id="dialog-email-error"></p>
                    </div>` : ''}
                    <div class="field dialog-field">
                        <label for="dialog-password">${label}</label>
                        <input type="password" id="dialog-password" autocomplete="${autocomplete}" aria-describedby="dialog-password-error">
                        <p class="field-error" id="dialog-password-error"></p>
                    </div>
                </div>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-close>Batal</button>
                    <button type="submit" class="btn ${isDanger ? 'btn-danger' : 'btn-primary'}">${esc(submitText)}</button>
                </div>
            </form>`
        });
        const input = dialog.querySelector('#dialog-password');
        const emailInput = dialog.querySelector('#dialog-email');
        const newEmail = () => emailInput?.value.trim().toLowerCase();
        (emailInput || input).focus();
        setupForm(dialog.querySelector('form'), () => [
            ...(emailInput ? [[emailInput, checkNewEmail(newEmail())]] : []),
            [input, validate(input.value)]
        ], async () => {
            try {
                await onSubmit(input.value, newEmail());
                dialog.close();
            } catch (error) {
                console.error(error);
                const wrong = emailInput && /EMAIL/.test(error.code) ? emailInput : input;
                const wrongPassword = autocomplete === 'current-password' && error.code === 'INVALID_LOGIN_CREDENTIALS';
                setFieldError(wrong, wrongPassword ? 'Kata sandi salah.' : error.message);
                wrong.focus();
            }
        });
    }

    byId('btn-move').addEventListener('click', () => {
        const user = getUser();
        askPassword({
            title: 'Pindahkan ke akun online?',
            message: `Akun online dibuat dengan email ${user.email}. Pakai email yang benar-benar milikmu, karena tautan lupa kata sandi dikirim ke sana.`,
            label: 'Kata sandi untuk akun online <span class="field-hint">(minimal 6 karakter)</span>',
            autocomplete: 'new-password',
            submitText: 'Pindahkan',
            validate: Validation.validatePassword,
            onSubmit: async (value) => {
                try {
                    await moveOnline(user, value);
                } catch (error) {
                    throw error.code === 'INVALID_LOGIN_CREDENTIALS'
                        ? new Error('Email ini sudah punya akun online dengan kata sandi lain. Isi kata sandi akun itu.', { cause: error }) : error;
                }
                window.location.reload();
            }
        });
    });

    // Akun demo dipakai bersama dan selalu dibuat ulang, jadi tidak perlu dihapus
    if (currentUser.id === DEMO_USER.id) byId('delete-row').remove();
    else byId('btn-delete').addEventListener('click', () => {
        const total = Storage.getUserCollection(currentUser.id).length;
        const title = 'Hapus akun?';
        const message = `Akun ${currentUser.email}, ${total} game beserta catatannya, dan target tahunan dihapus permanen dari ${online ? 'semua perangkat' : 'browser ini'}. `
            + 'Ini tidak bisa dibatalkan. Kalau raknya masih dibutuhkan, ekspor dulu lewat Cadangan koleksi.';
        if (online) {
            askPassword({
                title,
                message,
                submitText: 'Hapus akun',
                isDanger: true,
                onSubmit: async (value) => {
                    await deleteOnline(currentUser, value);
                    window.location.href = 'login.html';
                }
            });
            return;
        }
        Modal.confirm({
            title,
            message,
            confirmText: 'Hapus akun',
            isDanger: true,
            onConfirm: () => {
                forget(currentUser.id);
                Auth.logout();
                window.location.href = 'login.html';
            }
        });
    });

    byId('btn-logout').addEventListener('click', async (e) => {
        e.currentTarget.disabled = true;
        if (online) await logoutOnline(currentUser.id);
        else Auth.logout();
        window.location.href = 'login.html';
    });

    byId('btn-clear').addEventListener('click', () => {
        const total = Storage.getUserCollection(currentUser.id).length;
        Modal.confirm({
            title: 'Kosongkan rak?',
            message: `Semua ${total} game beserta rating dan catatannya akan dihapus${online ? ' dari semua perangkat' : ''}. Tindakan ini tidak bisa dibatalkan.`,
            confirmText: 'Hapus semua game',
            isDanger: true,
            onConfirm: () => {
                Storage.saveCollections(Storage.getCollections().filter(game => game.userId !== currentUser.id));
                Toast.success('Rak sudah dikosongkan.');
                renderProfile();
            }
        });
    });
}
