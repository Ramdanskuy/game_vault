/* assets/js/validation.js */
import { Storage } from './storage.js';

export const Validation = {
    validateEmail(email) {
        if (!email) return 'Email diperlukan.';
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) return 'Masukkan alamat email yang valid.';
        return null;
    },

    validatePassword(password) {
        if (!password) return 'Kata sandi diperlukan.';
        if (password.length < 6) return 'Kata sandi harus terdiri dari minimal 6 karakter.';
        return null;
    },

    validateUsername(username) {
        if (!username) return 'Nama pengguna diperlukan.';
        if (username.trim().length < 3) return 'Nama pengguna harus terdiri dari minimal 3 karakter.';
        return null;
    },

    validateConfirmPassword(password, confirmPassword) {
        if (!confirmPassword) return 'Silakan konfirmasi kata sandi Anda.';
        if (password !== confirmPassword) return 'Kata sandi tidak cocok.';
        return null;
    },

    checkEmailExists(email, excludeUserId = null) {
        const users = Storage.getUsers();
        return users.some(user => user.email.toLowerCase() === email.toLowerCase() && user.id !== excludeUserId);
    }
};

