/* assets/js/modules/authPage.js — bagian bersama halaman Masuk dan Daftar */
import { Api } from '../api.js';
import { icon } from '../icons.js';
import { BRAND } from '../components/navbar.js';
import { esc, thumb } from '../ui.js';

const SPINES = 12;

/** Dinding punggung kotak dari game yang paling banyak dikoleksi */
async function fillWall() {
    const wall = document.getElementById('auth-wall');
    wall.innerHTML = '<div class="wall-spine"></div>'.repeat(SPINES);
    if (getComputedStyle(wall).display === 'none') return;
    try {
        const { results } = await Api.getMostCollected(SPINES);
        results.forEach((game, index) => {
            const spine = wall.children[index];
            spine.innerHTML = `<img src="${esc(thumb(game.background_image, 640))}" alt=""><span>${esc(game.name)}</span>`;
            const img = spine.querySelector('img');
            img.addEventListener('load', () => spine.classList.add('is-ready'));
            img.addEventListener('error', () => { img.remove(); spine.classList.add('is-ready'); });
        });
    } catch (error) {
        console.error(error); // dinding polos tetap layak tampil
    }
}

function setupReveal() {
    document.querySelectorAll('[data-reveal]').forEach(button => {
        button.addEventListener('click', () => {
            const input = document.getElementById(button.dataset.reveal);
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            button.innerHTML = icon(show ? 'eye-off' : 'eye');
            button.setAttribute('aria-pressed', String(show));
        });
    });
}

document.getElementById('auth-brand').innerHTML = BRAND;
setupReveal();
fillWall();
