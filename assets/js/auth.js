/* assets/js/auth.js */
import { Storage } from './storage.js';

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
        if (user) {
            const sessionUser = {
                id: user.id,
                username: user.username,
                email: user.email
            };
            Storage.setCurrentUser(sessionUser);
            return { success: true, user: sessionUser };
        }
        return { success: false, message: 'Email atau kata sandi salah.' };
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
