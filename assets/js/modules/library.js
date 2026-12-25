/* assets/js/modules/library.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { STATUSES } from '../status.js';
import { icon } from '../icons.js';
import { esc, listOf } from '../ui.js';
import { GameCard } from '../components/gameCard.js';
import { createGameActions } from '../components/gameActions.js';

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const form = document.getElementById('library-filters');
    const tabsEl = document.getElementById('status-tabs');
    const gamesEl = document.getElementById('games');
    const countEl = document.getElementById('result-count');
    const actions = createGameActions(render);

    const requested = new URLSearchParams(window.location.search).get('status');
    let status = STATUSES.some(item => item.value === requested) ? requested : '';
    let view = Storage.getSettings(currentUser.id).libraryView || 'covers';

    const SORTS = {
        added: (a, b) => new Date(b.dateAdded || 0) - new Date(a.dateAdded || 0),
        title: (a, b) => a.title.localeCompare(b.title, 'id'),
        rating: (a, b) => (b.rating || 0) - (a.rating || 0),
        release: (a, b) => String(b.releaseDate || '').localeCompare(String(a.releaseDate || ''))
    };

    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('input', render);
    form.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-status]');
        const switcher = e.target.closest('[data-view]');
        if (tab) {
            status = tab.dataset.status;
            render();
            tabsEl.querySelector('[aria-pressed="true"]').focus();
        }
        if (switcher) {
            view = switcher.dataset.view;
            Storage.saveSettings(currentUser.id, { libraryView: view });
            render();
        }
    });
    gamesEl.addEventListener('click', (e) => {
        if (!e.target.closest('[data-reset]')) return;
        form.reset();
        status = '';
        render();
    });

    render();

    function render() {
        const collection = Storage.getUserCollection(currentUser.id);
        fillSelect(form.genre, 'Semua genre', collection.flatMap(game => listOf(game.genres)));
        fillSelect(form.platform, 'Semua platform', collection.flatMap(game => listOf(game.platforms)));

        const query = form.q.value.trim().toLowerCase();
        const matches = collection.filter(game =>
            game.title.toLowerCase().includes(query)
            && (!form.genre.value || listOf(game.genres).includes(form.genre.value))
            && (!form.platform.value || listOf(game.platforms).includes(form.platform.value))
            && (!form.favorite.checked || game.favorite));

        renderTabs(matches);
        const games = matches.filter(game => !status || game.status === status).sort(SORTS[form.sort.value]);

        countEl.textContent = games.length === collection.length ? `${collection.length} game` : `${games.length} dari ${collection.length} game`;
        form.hidden = collection.length === 0;
        form.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', button.dataset.view === view));

        if (games.length === 0) {
            gamesEl.innerHTML = collection.length === 0
                ? `<div class="empty">
                        <h2>Rak kamu masih kosong</h2>
                        <p>Cari game di database RAWG, lalu taruh di sini lengkap dengan status dan catatanmu.</p>
                        <a class="btn btn-primary" href="add-game.html">${icon('plus')}Tambah game pertama</a>
                    </div>`
                : `<div class="empty">
                        <h2>Tidak ada game yang cocok</h2>
                        <p>Coba kata kunci lain atau longgarkan saringannya.</p>
                        <button type="button" class="btn" data-reset>Hapus semua saringan</button>
                    </div>`;
            return;
        }

        const list = document.createElement('ul');
        list.className = view === 'spines' ? 'shelf-spines' : 'shelf';
        list.append(...games.map(game => (view === 'spines' ? GameCard.spine(game) : GameCard.render(game, actions))));
        gamesEl.replaceChildren(list);
    }

    function renderTabs(matches) {
        const tabs = [{ value: '', label: 'Semua' }, ...STATUSES];
        tabsEl.innerHTML = tabs.map(tab => {
            const count = tab.value ? matches.filter(game => game.status === tab.value).length : matches.length;
            return `<button type="button" data-status="${tab.value}" aria-pressed="${tab.value === status}">${tab.label} <span>${count}</span></button>`;
        }).join('');
    }

    function fillSelect(select, allLabel, values) {
        const current = select.value;
        const options = [...new Set(values)].sort((a, b) => a.localeCompare(b));
        select.innerHTML = `<option value="">${allLabel}</option>`
            + options.map(value => `<option value="${esc(value)}">${esc(value)}</option>`).join('');
        select.value = options.includes(current) ? current : '';
    }
}
