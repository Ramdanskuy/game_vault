/* assets/js/router.js */
import { Auth } from './auth.js';

export const Router = {
    checkAuth() {
        const path = window.location.pathname;
        const isLoggedIn = Auth.isLoggedIn();

        const isAuthPage = path.endsWith('/login.html') || path.endsWith('/register.html');

        if (!isLoggedIn && !isAuthPage) {
            // Not logged in, trying to access protected page
            window.location.href = 'login.html';
        } else if (isLoggedIn && isAuthPage) {
            // Logged in, trying to access login/register
            window.location.href = 'index.html';
        }
    }
};
