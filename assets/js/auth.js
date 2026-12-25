/* assets/js/auth.js */
import { DEMO_USER, Storage } from './storage.js';

export const Auth = {
    register(username, email, password) {
        const newUser = {
            id: 'user-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
            username: username.trim(),
            email: email.trim().toLowerCase(),
            password: password, // plaintext for simple project requirement
            bio: '',
            avatarDataUrl: null,
            joinDate: new Date().toISOString()
        };
        Storage.addUser(newUser);
        return newUser;
    },

    login(email, password) {
        const users = Storage.getUsers();
        const user = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password);
        if (user) return this.startSession(user);
        return { success: false, message: 'Email atau kata sandi salah.' };
    },

    /** Dicari lewat id, jadi tetap jalan walau email atau kata sandi akun demo sudah diubah */
    loginDemo() {
        let user = Storage.getUsers().find(u => u.id === DEMO_USER.id);
        if (!user) {
            user = DEMO_USER;
            Storage.addUser(user);
        }
        return this.startSession(user);
    },

    startSession({ id, username, email }) {
        const user = { id, username, email };
        Storage.setCurrentUser(user);
        return { success: true, user };
    },

    logout() {
        Storage.setCurrentUser(null);
    },

    isLoggedIn() {
        return Storage.getCurrentUser() !== null;
    },

    getCurrentUser() {
        return Storage.getCurrentUser();
    }
};
