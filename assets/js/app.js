/* assets/js/app.js */
import { Router } from './router.js';
import { Theme } from './theme.js';
import { Auth } from './auth.js';
import { Navbar } from './components/navbar.js';
import { Sidebar } from './components/sidebar.js';

document.addEventListener('DOMContentLoaded', () => {
    // 1. Check authentication status and redirect if necessary
    Router.checkAuth();

    // 2. Initialize the theme based on logged-in user or global preference
    const currentUser = Auth.getCurrentUser();
    const userId = currentUser ? currentUser.id : null;
    Theme.init(userId);

    // 3. Render common layout components if they exist in the HTML structure
    if (document.querySelector('aside.app-sidebar')) {
        Sidebar.render();
    }
    
    if (document.querySelector('header.app-header')) {
        // Derive page title from document title or a custom data attribute on body
        const pageTitle = document.body.getAttribute('data-page-title') || document.title || 'GameVault';
        Navbar.render(pageTitle);
    }
});
