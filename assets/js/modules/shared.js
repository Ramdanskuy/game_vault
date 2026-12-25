/* assets/js/modules/shared.js — rak milik orang lain, dibuka lewat tautan tanpa perlu masuk */
import { isCloudReady, readPublicShelf } from '../cloud.js';
import { fromPublic, isShareId } from '../share.js';
import { STATUSES } from '../status.js';
import { GameCard } from '../components/gameCard.js';
import { avatar } from '../components/navbar.js';

const byId = (id) => document.getElementById(id);
const gamesEl = byId('games');
const tabsEl = byId('status-tabs');

let games = [];
let status = '';

tabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-status]');
    if (!tab) return;
    status = tab.dataset.status;
    render();
    tabsEl.querySelector('[aria-pressed="true"]').focus();
});
gamesEl.addEventListener('click', (e) => { if (e.target.closest('[data-retry]')) load(); });

load();

async function load() {
    const id = new URLSearchParams(window.location.search).get('id');
    let data;
    try {
        data = isShareId(id) && await isCloudReady() ? await readPublicShelf(id) : null;
    } catch (error) {
        console.error(error);
        showMessage('Rak belum bisa dibuka', error.message, '<button type="button" class="btn" data-retry>Coba lagi</button>');
        return;
    }
    if (!data) {
        showMessage('Rak ini tidak ditemukan', 'Tautannya salah, atau pemiliknya sudah mematikan rak publiknya.');
        return;
    }

    const shelf = fromPublic(data);
    games = shelf.games;
    document.title = `Rak ${shelf.username} - GameVault`;
    byId('shared-avatar').innerHTML = avatar(shelf);
    byId('shared-name').textContent = `Rak ${shelf.username}`;
    byId('shared-counts').textContent = `${games.length} game, ${games.filter(game => game.status === 'Completed').length} tamat`;
    byId('shared-head').hidden = false;
    if (!games.length) {
        showMessage('Raknya masih kosong', 'Belum ada game yang ditaruh di sini.');
        return;
    }
    byId('shared-toolbar').hidden = false;
    render();
}

function render() {
    const count = (value) => games.filter(game => game.status === value).length;
    const tabs = [{ value: '', label: 'Semua' }, ...STATUSES.filter(item => count(item.value))];
    tabsEl.innerHTML = tabs.map(tab => `<button type="button" data-status="${tab.value}" aria-pressed="${tab.value === status}">${tab.label} <span>${tab.value ? count(tab.value) : games.length}</span></button>`).join('');

    const list = document.createElement('ul');
    list.className = 'shelf';
    list.append(...games.filter(game => !status || game.status === status).map(GameCard.shared));
    gamesEl.replaceChildren(list);
}

/** title dan text ditulis sebagai teks biasa; action adalah HTML dari file ini */
function showMessage(title, text, action = '') {
    gamesEl.innerHTML = `<div class="empty" role="status"><h2></h2><p></p>${action}</div>`;
    gamesEl.querySelector('h2').textContent = title;
    gamesEl.querySelector('p').textContent = text;
}
