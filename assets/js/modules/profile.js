/* assets/js/modules/profile.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { Theme } from '../theme.js';
import { Validation } from '../validation.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';
import { UI } from '../ui.js';

document.addEventListener('DOMContentLoaded', () => {
    const currentUser = Auth.getCurrentUser();
    if (!currentUser) return;

    // Fetch the full user record (for password field etc)
    const allUsers = Storage.getUsers();
    let fullUser = allUsers.find(u => u.id === currentUser.id) || currentUser;

    // ─── Element References ────────────────────────────────────────────────────
    const profileAvatar = document.getElementById('profile-avatar');
    const profileAvatarChar = document.getElementById('profile-avatar-char');
    const profileUsername = document.getElementById('profile-username');
    const profileEmail = document.getElementById('profile-email');
    const displayUsername = document.getElementById('display-username');
    const displayEmail = document.getElementById('display-email');
    const displayBio = document.getElementById('display-bio');
    const displayJoinDate = document.getElementById('display-join-date');

    const sidebarStatTotal = document.getElementById('sidebar-stat-total');
    const sidebarStatFav = document.getElementById('sidebar-stat-fav');
    const sidebarStatDone = document.getElementById('sidebar-stat-done');
    const storageCountEl = document.getElementById('settings-storage-count');

    const themeToggle = document.getElementById('profile-theme-toggle');
    const logoutBtn = document.getElementById('profile-logout-btn');
    const clearDataBtn = document.getElementById('btn-clear-data');

    // Edit profile refs
    const btnToggleEdit = document.getElementById('btn-toggle-edit');
    const btnCancelEdit = document.getElementById('btn-cancel-edit');
    const editFieldsContainer = document.getElementById('edit-fields-container');
    const editForm = document.getElementById('edit-profile-form');
    const editUsernameInput = document.getElementById('edit-username');
    const editEmailInput = document.getElementById('edit-email');
    const editBioInput = document.getElementById('edit-bio');
    const editNewPasswordInput = document.getElementById('edit-new-password');
    const editConfirmPasswordInput = document.getElementById('edit-confirm-password');
    const groupConfirmPassword = document.getElementById('group-confirm-new-password');

    // Avatar upload
    const btnChangeAvatar = document.getElementById('btn-change-avatar');
    const avatarWrapper = document.getElementById('avatar-wrapper');
    const avatarFileInput = document.getElementById('avatar-file-input');

    // ─── Init ─────────────────────────────────────────────────────────────────
    function init() {
        renderProfile();
        renderStats();
        syncThemeToggle();
        setupEventListeners();
    }

    function renderProfile() {
        const bio = fullUser.bio || '';
        const joinDate = fullUser.joinDate
            ? new Date(fullUser.joinDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
            : 'Not recorded';

        // Sidebar
        profileUsername.textContent = fullUser.username;
        profileEmail.textContent = fullUser.email;
        profileAvatarChar.textContent = fullUser.username.charAt(0).toUpperCase();

        // Avatar photo
        if (fullUser.avatarDataUrl) {
            profileAvatarChar.style.display = 'none';
            let img = profileAvatar.querySelector('img');
            if (!img) {
                img = document.createElement('img');
                profileAvatar.appendChild(img);
            }
            img.src = fullUser.avatarDataUrl;
            img.alt = fullUser.username + ' avatar';
        } else {
            profileAvatarChar.style.display = 'block';
            const img = profileAvatar.querySelector('img');
            if (img) img.remove();
        }

        // Display fields
        displayUsername.textContent = fullUser.username;
        displayEmail.textContent = fullUser.email;
        displayBio.textContent = bio || 'No bio yet.';
        displayBio.style.fontStyle = bio ? 'normal' : 'italic';
        displayJoinDate.textContent = joinDate;
    }

    function renderStats() {
        const collection = Storage.getUserCollection(currentUser.id);
        const total = collection.length;
        const favorites = collection.filter(g => g.favorite).length;
        const completed = collection.filter(g => g.status === 'Completed').length;

        sidebarStatTotal.textContent = total;
        sidebarStatFav.textContent = favorites;
        sidebarStatDone.textContent = completed;
        storageCountEl.textContent = `${total} games saved in your library.`;
    }

    function syncThemeToggle() {
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        themeToggle.checked = currentTheme === 'dark';
    }

    // ─── Event Listeners ──────────────────────────────────────────────────────
    function setupEventListeners() {
        // Theme toggle
        themeToggle.addEventListener('change', () => {
            Theme.toggleTheme(currentUser.id);
            Toast.success('Preferensi tema disimpan.');
            // Re-sync navbar icons if present
            const sunIcon = document.querySelector('.sun-icon');
            const moonIcon = document.querySelector('.moon-icon');
            if (sunIcon && moonIcon) {
                const t = document.documentElement.getAttribute('data-theme') || 'dark';
                sunIcon.style.display = t === 'light' ? 'none' : 'block';
                moonIcon.style.display = t === 'light' ? 'block' : 'none';
            }
        });

        // Logout
        logoutBtn.addEventListener('click', () => {
            Modal.confirm({
                title: 'Logout',
                message: 'Are you sure you want to log out of GameVault?',
                confirmText: 'Logout',
                isDanger: true,
                onConfirm: () => {
                    Auth.logout();
                    Toast.success('Logged out successfully.');
                    setTimeout(() => { window.location.href = 'login.html'; }, 500);
                }
            });
        });

        // Clear data
        clearDataBtn.addEventListener('click', () => {
            Modal.confirm({
                title: 'Clear Collection Data',
                message: 'Apakah Anda yakin ingin menghapus semua game dari koleksi Anda secara permanen? Ini tidak dapat dibatalkan.',
                confirmText: 'Clear All',
                isDanger: true,
                onConfirm: () => {
                    const all = Storage.getCollections();
                    const filtered = all.filter(item => item.userId !== currentUser.id);
                    Storage.saveCollections(filtered);
                    Toast.success('Koleksi Anda telah dihapus.');
                    renderStats();
                }
            });
        });

        // Toggle edit form
        btnToggleEdit.addEventListener('click', () => {
            const isOpen = editFieldsContainer.classList.contains('open');
            if (isOpen) {
                closeEditForm();
            } else {
                openEditForm();
            }
        });

        btnCancelEdit.addEventListener('click', closeEditForm);

        // Show/hide confirm password when new password field is filled
        editNewPasswordInput.addEventListener('input', () => {
            if (editNewPasswordInput.value.length > 0) {
                groupConfirmPassword.style.display = 'block';
            } else {
                groupConfirmPassword.style.display = 'none';
                editConfirmPasswordInput.value = '';
            }
        });

        // Save edit form
        editForm.addEventListener('submit', (e) => {
            e.preventDefault();
            handleSaveProfile();
        });

        // Avatar change
        btnChangeAvatar.addEventListener('click', () => avatarFileInput.click());
        avatarWrapper.addEventListener('click', (e) => {
            if (e.target !== btnChangeAvatar && !btnChangeAvatar.contains(e.target)) {
                avatarFileInput.click();
            }
        });

        avatarFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (!file.type.startsWith('image/')) {
                Toast.error('Silakan pilih file gambar yang valid.');
                return;
            }
            if (file.size > 2 * 1024 * 1024) {
                Toast.error('Ukuran gambar tidak boleh lebih dari 2MB.');
                return;
            }

            const reader = new FileReader();
            reader.onload = (ev) => {
                const dataUrl = ev.target.result;
                saveAvatarDataUrl(dataUrl);
                Toast.success('Foto profil diperbarui!');
            };
            reader.readAsDataURL(file);
        });
    }

    function openEditForm() {
        editUsernameInput.value = fullUser.username;
        editEmailInput.value = fullUser.email;
        editBioInput.value = fullUser.bio || '';
        editNewPasswordInput.value = '';
        editConfirmPasswordInput.value = '';
        groupConfirmPassword.style.display = 'none';

        editFieldsContainer.classList.add('open');
        btnToggleEdit.querySelector('span').textContent = 'Cancel';
    }

    function closeEditForm() {
        editFieldsContainer.classList.remove('open');
        btnToggleEdit.querySelector('span').textContent = 'Edit';
        // Reset errors
        document.querySelectorAll('.form-group.has-error').forEach(g => g.classList.remove('has-error'));
    }

    function handleSaveProfile() {
        const newUsername = editUsernameInput.value.trim();
        const newEmail = editEmailInput.value.trim().toLowerCase();
        const newBio = editBioInput.value.trim();
        const newPassword = editNewPasswordInput.value;
        const confirmPassword = editConfirmPasswordInput.value;

        // Reset errors
        document.querySelectorAll('.form-group.has-error').forEach(g => g.classList.remove('has-error'));

        let hasError = false;

        const usernameErr = Validation.validateUsername(newUsername);
        if (usernameErr) {
            showFieldError('edit-username', usernameErr);
            hasError = true;
        }

        const emailErr = Validation.validateEmail(newEmail);
        if (emailErr) {
            showFieldError('edit-email', emailErr);
            hasError = true;
        } else if (Validation.checkEmailExists(newEmail, currentUser.id)) {
            showFieldError('edit-email', 'Email ini sudah terdaftar di akun lain.');
            hasError = true;
        }

        if (newPassword.length > 0) {
            const passErr = Validation.validatePassword(newPassword);
            if (passErr) {
                showFieldError('edit-new-password', passErr);
                hasError = true;
            } else if (newPassword !== confirmPassword) {
                showFieldError('edit-confirm-password', 'Kata sandi tidak cocok.');
                hasError = true;
            }
        }

        if (hasError) return;

        // Save changes to LocalStorage
        const allUsers = Storage.getUsers();
        const userIndex = allUsers.findIndex(u => u.id === currentUser.id);
        if (userIndex === -1) {
            Toast.error('User not found. Please re-login.');
            return;
        }

        allUsers[userIndex].username = newUsername;
        allUsers[userIndex].email = newEmail;
        allUsers[userIndex].bio = newBio;
        if (newPassword.length > 0) {
            allUsers[userIndex].password = newPassword;
        }

        Storage.saveUsers(allUsers);

        // Update current session user
        const updatedSession = { id: currentUser.id, username: newUsername, email: newEmail };
        Storage.setCurrentUser(updatedSession);

        // Refresh local reference
        fullUser = allUsers[userIndex];

        renderProfile();
        closeEditForm();
        Toast.success('Profil berhasil diperbarui!');
    }

    function saveAvatarDataUrl(dataUrl) {
        const allUsers = Storage.getUsers();
        const userIndex = allUsers.findIndex(u => u.id === currentUser.id);
        if (userIndex !== -1) {
            allUsers[userIndex].avatarDataUrl = dataUrl;
            Storage.saveUsers(allUsers);
            fullUser = allUsers[userIndex];
            renderProfile();
        }
    }

    function showFieldError(inputId, message) {
        const input = document.getElementById(inputId);
        if (!input) return;
        const group = input.closest('.form-group');
        if (group) {
            group.classList.add('has-error');
            const errEl = group.querySelector('.form-error-msg');
            if (errEl) errEl.textContent = message;
        }
    }

    // ─── Run ──────────────────────────────────────────────────────────────────
    init();
});
