/* assets/js/theme-boot.js
   Skrip biasa di <head>: memasang tema sebelum halaman digambar supaya tidak berkedip. */
(function () {
    try {
        var user = JSON.parse(localStorage.getItem('gamevault_currentUser'));
        var all = JSON.parse(localStorage.getItem('gamevault_settings')) || {};
        var global = JSON.parse(localStorage.getItem('gamevault_global_settings')) || {};
        var theme = (user && all[user.id] && all[user.id].theme) || global.theme;
        if (theme) document.documentElement.setAttribute('data-theme', theme);
        if (theme === 'light') document.querySelector('meta[name="theme-color"]').content = '#f7f8f8';
    } catch (error) { /* pakai tema bawaan */ }
})();
