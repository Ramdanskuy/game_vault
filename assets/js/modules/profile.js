/* assets/js/modules/profile.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { Theme } from '../theme.js';
import { Validation } from '../validation.js';
import { createBackup, newGamesOnly, readBackup } from '../backup.js';
import { getGoals, saveGoals } from '../goal.js';
import { today } from '../playlog.js';
import { install, isAppleMobile, isInstalled, onInstallable } from '../pwa.js';
import { avatar, Navbar } from '../components/navbar.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { clearFieldErrors, formatDate, setFieldError } from '../ui.js';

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
            ? `${games.length} game beserta rating dan catatannya akan dihapus permanen.`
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
            [username, Validation.validateUsername(username.value)],
            [email, Validation.validateEmail(newEmail)
                || (Validation.checkEmailExists(newEmail, currentUser.id) && 'Email ini sudah dipakai akun lain.')]
        ];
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

        const changes = { username: username.value.trim(), email: newEmail, bio: bio.value.trim() };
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
        byId('install-info').textContent = 'Di Safari, buka menu Bagikan lalu pilih Tambah ke Layar Utama. Akun dan rak di aplikasi terpisah dari Safari, jadi ekspor koleksi dulu dan impor lagi di sana.';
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

    byId('btn-logout').addEventListener('click', () => {
        Auth.logout();
        window.location.href = 'login.html';
    });

    byId('btn-clear').addEventListener('click', () => {
        const total = Storage.getUserCollection(currentUser.id).length;
        Modal.confirm({
            title: 'Kosongkan rak?',
            message: `Semua ${total} game beserta rating dan catatannya akan dihapus. Tindakan ini tidak bisa dibatalkan.`,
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
