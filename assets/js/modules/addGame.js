/* assets/js/modules/addGame.js */
import { Auth } from '../auth.js';
import { Api, ApiKeyError, OfflineError } from '../api.js';
import { isReleased, releaseOf, upcomingGames } from '../releases.js';
import { Storage } from '../storage.js';
import { GameCard } from '../components/gameCard.js';
import { GameForm } from '../components/gameForm.js';
import { Toast } from '../components/toast.js';

const PAGE_SIZE = 20;
const LISTS = {
    popular: (page) => Api.getPopularGames(PAGE_SIZE, page),
    trending: (page) => Api.getTrendingGames(PAGE_SIZE, page),
    upcoming: async () => ({ results: await upcomingGames(), count: 0 }) // tampil sekaligus, tanpa halaman berikutnya
};

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const form = document.getElementById('search-form');
    const heading = document.getElementById('list-heading');
    const tabs = document.getElementById('discover-tabs');
    const clearBtn = document.getElementById('clear-search');
    const resultsEl = document.getElementById('results');
    const pager = document.getElementById('pager');

    let list = 'popular';
    let query = '';
    let page = 1;
    let requestId = 0;

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        query = form.q.value.trim();
        page = 1;
        load();
    });
    // Tombol silang bawaan input pencarian
    form.q.addEventListener('input', () => { if (!form.q.value && query) resetSearch(); });
    clearBtn.addEventListener('click', resetSearch);

    tabs.addEventListener('click', (e) => {
        const tab = e.target.closest('[data-list]');
        if (!tab) return;
        list = tab.dataset.list;
        page = 1;
        load();
    });

    pager.addEventListener('click', (e) => {
        const button = e.target.closest('[data-step]');
        if (!button) return;
        page += Number(button.dataset.step);
        load();
        heading.scrollIntoView({ block: 'center' });
    });

    load();

    function resetSearch() {
        form.reset();
        query = '';
        page = 1;
        load();
    }

    async function load() {
        const id = ++requestId;
        heading.textContent = query ? `Hasil untuk “${query}”` : 'Temukan game';
        tabs.hidden = Boolean(query);
        clearBtn.hidden = !query;
        document.getElementById('list-note').hidden = Boolean(query) || list !== 'upcoming';
        tabs.querySelectorAll('button').forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.list === list));
        pager.hidden = true;
        resultsEl.setAttribute('aria-busy', 'true');
        resultsEl.innerHTML = `<ul class="shelf" aria-label="Memuat">${`<li class="case is-loading">
            <div class="case-front"></div><div class="case-label"><h3></h3><p></p></div></li>`.repeat(12)}</ul>`;

        try {
            const data = await (query ? Api.searchGames(query, page, PAGE_SIZE) : LISTS[list](page));
            if (id !== requestId) return; // sudah ada permintaan yang lebih baru
            renderResults(data);
        } catch (error) {
            if (id !== requestId) return;
            console.error(error);
            const reason = error instanceof OfflineError
                ? 'Kamu sedang offline. Mencari game baru butuh internet, tetapi rak kamu tetap bisa dibuka.'
                : error instanceof ApiKeyError
                    ? 'Kunci RAWG belum diisi. Isi di <code>assets/js/config.js</code>, lalu muat ulang halaman.'
                    : 'RAWG tidak bisa dihubungi atau menolak kunci API. Periksa koneksi internet dan kunci di <code>assets/js/config.js</code>, lalu muat ulang halaman.';
            resultsEl.innerHTML = `<div class="empty">
                <h3>Daftar game gagal dimuat</h3>
                <p>${reason}</p>
                <button type="button" class="btn btn-primary">Coba lagi</button>
            </div>`;
            resultsEl.querySelector('button').addEventListener('click', load);
        }
        resultsEl.removeAttribute('aria-busy');
    }

    function renderResults({ results, count }) {
        if (results.length === 0) {
            resultsEl.innerHTML = `<div class="empty">
                <h3>Game tidak ditemukan</h3>
                <p>Coba ejaan lain atau judul aslinya dalam bahasa Inggris.</p>
            </div>`;
            return;
        }

        const owned = new Set(Storage.getUserCollection(currentUser.id).map(game => game.rawgId));
        const shelf = document.createElement('ul');
        shelf.className = 'shelf';
        shelf.append(...results.map(game => GameCard.result(game, { owned: owned.has(game.id), onAdd: openForm })));
        resultsEl.replaceChildren(shelf);

        const totalPages = Math.ceil(count / PAGE_SIZE);
        pager.hidden = totalPages <= 1;
        document.getElementById('pager-info').textContent = `Halaman ${page.toLocaleString('id-ID')} dari ${totalPages.toLocaleString('id-ID')}`;
        pager.querySelector('[data-step="-1"]').disabled = page <= 1;
        pager.querySelector('[data-step="1"]').disabled = page >= totalPages;
    }

    function openForm(game, markOwned) {
        GameForm.open({
            title: 'Tambah ke rak',
            game: { title: game.name, status: isReleased({ releaseDate: releaseOf(game) }) ? 'Playing' : 'Wishlist', rating: 0 },
            submitText: 'Simpan ke rak',
            onSave: (choices) => {
                Storage.addGameToCollection({
                    id: 'game-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
                    userId: currentUser.id,
                    rawgId: game.id,
                    title: game.name,
                    coverImage: game.background_image || '',
                    genres: (game.genres || []).map(genre => genre.name).join(', '),
                    platforms: (game.platforms || []).map(item => item.platform.name).join(', '),
                    releaseDate: releaseOf(game),
                    ...choices,
                    dateAdded: new Date().toISOString()
                });
                markOwned();
                Toast.success(`${game.name} masuk rak.`);
            }
        });
    }
}
