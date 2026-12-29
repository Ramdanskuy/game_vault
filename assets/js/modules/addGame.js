/* assets/js/modules/addGame.js */
import { Auth } from '../auth.js';
import { Api, ApiKeyError, OfflineError } from '../api.js';
import { RecommendError, canRecommend, lastPicks, recommend } from '../recommend.js';
import { fromRawg, isReleased, releaseOf, upcomingGames } from '../releases.js';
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
    const morePicks = document.getElementById('more-picks');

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

    morePicks.querySelector('button').addEventListener('click', askPicks);
    canRecommend(currentUser.id).then(isAllowed => { tabs.querySelector('[data-list="forYou"]').hidden = !isAllowed; });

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
        morePicks.hidden = true;
        if (!query && list === 'forYou') {
            resultsEl.removeAttribute('aria-busy');
            const last = lastPicks(currentUser.id);
            if (last) renderPicks(last);
            else introducePicks();
            return;
        }
        showLoading();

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
                    : 'RAWG sedang tidak bisa dihubungi. Periksa koneksi internet, lalu coba lagi.';
            showMessage('Daftar game gagal dimuat', reason, 'Coba lagi', load);
        }
        resultsEl.removeAttribute('aria-busy');
    }

    function showLoading() {
        resultsEl.setAttribute('aria-busy', 'true');
        resultsEl.innerHTML = `<ul class="shelf" aria-label="Memuat">${`<li class="case is-loading">
            <div class="case-front"></div><div class="case-label"><h3></h3><p></p></div></li>`.repeat(12)}</ul>`;
    }

    function showMessage(title, text, buttonText, onClick) {
        resultsEl.innerHTML = `<div class="empty">
            <h3>${title}</h3>
            <p>${text}</p>
            <button type="button" class="btn btn-primary">${buttonText}</button>
        </div>`;
        resultsEl.querySelector('button').addEventListener('click', onClick);
    }

    /** AI baru dihubungi setelah tombolnya ditekan, karena isi rak dikirim ke Google dan kuotanya terbatas */
    function introducePicks() {
        showMessage('Saran dari isi rakmu',
            'AI membaca judul, genre, status, rating, dan jam main di rakmu, lalu memilih game yang mungkin kamu suka. Data itu dikirim ke Google Gemini; catatan pribadi tidak ikut.',
            'Minta saran', askPicks);
    }

    async function askPicks() {
        const id = ++requestId;
        morePicks.hidden = true;
        showLoading();
        try {
            const result = await recommend(currentUser.id, Storage.getUserCollection(currentUser.id));
            if (id !== requestId) return;
            renderPicks(result);
        } catch (error) {
            if (id !== requestId) return;
            console.error(error);
            showMessage('Saran belum didapat', error instanceof RecommendError ? error.message : 'Ada yang salah. Coba lagi sebentar lagi.', 'Coba lagi', askPicks);
        }
        resultsEl.removeAttribute('aria-busy');
    }

    function renderPicks({ picks }) {
        renderShelf(picks.map(pick => pick.game), new Map(picks.map(pick => [pick.game.id, pick.reason])));
        morePicks.hidden = false;
    }

    function renderShelf(games, reasons = new Map()) {
        const owned = new Set(Storage.getUserCollection(currentUser.id).map(game => game.rawgId));
        const shelf = document.createElement('ul');
        shelf.className = 'shelf';
        shelf.append(...games.map(game => GameCard.result(game, { owned: owned.has(game.id), onAdd: openForm, reason: reasons.get(game.id) })));
        resultsEl.replaceChildren(shelf);
    }

    function renderResults({ results, count }) {
        if (results.length === 0) {
            resultsEl.innerHTML = `<div class="empty">
                <h3>Game tidak ditemukan</h3>
                <p>Coba ejaan lain atau judul aslinya dalam bahasa Inggris.</p>
            </div>`;
            return;
        }

        renderShelf(results);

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
                    ...fromRawg(game),
                    ...choices,
                    dateAdded: new Date().toISOString()
                });
                markOwned();
                Toast.success(`${game.name} masuk rak.`);
            }
        });
    }
}
