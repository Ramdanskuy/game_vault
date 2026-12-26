/* assets/js/modules/detail.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { Api } from '../api.js';
import { statusOf } from '../status.js';
import { icon } from '../icons.js';
import { art, esc, formatDate, listOf, thumb } from '../ui.js';
import { statusField, ratingField, readTags, tagField } from '../components/gameForm.js';
import { isPlayField, playFields, readPlayFields, showPlayErrors, suggestDates } from '../playlog.js';
import { confirmDelete } from '../components/gameActions.js';
import { Toast } from '../components/toast.js';

const currentUser = Auth.getCurrentUser();
if (currentUser) start();

function start() {
    const id = new URLSearchParams(window.location.search).get('id');
    let game = Storage.getUserCollection(currentUser.id).find(item => item.id === id);
    if (!game) return showMissing();

    const form = document.getElementById('detail-form');
    const notesForm = document.getElementById('notes-form');
    const saveNotes = notesForm.querySelector('button');
    const factsEl = document.getElementById('detail-facts');
    const descEl = document.getElementById('detail-desc');

    // Data milik pengguna tampil langsung, tanpa menunggu RAWG
    document.title = `${game.title} - GameVault`;
    document.getElementById('detail-title').textContent = game.title;
    document.getElementById('detail-meta').textContent =
        [formatDate(game.releaseDate) && `Rilis ${formatDate(game.releaseDate)}`, `di rak sejak ${formatDate(game.dateAdded)}`].filter(Boolean).join(', ');
    document.getElementById('detail-status').innerHTML = statusField(game.status);
    document.getElementById('detail-play').innerHTML = playFields(game);
    document.getElementById('detail-rating').innerHTML = ratingField(game.rating);
    document.getElementById('detail-tags').innerHTML = tagField(game);
    form.favorite.checked = Boolean(game.favorite);
    notesForm.notes.value = game.notes || '';
    renderCase();
    renderFacts({ Genre: listOf(game.genres), Platform: listOf(game.platforms) });
    descEl.innerHTML = '<p class="muted">Memuat info dari RAWG…</p>';
    document.getElementById('detail').hidden = false;

    loadRawg();

    // Semua isian di atas langsung tersimpan saat diubah
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('change', (e) => {
        if (e.target.name === 'status') suggestDates(form, game);
        const { values, errors } = readPlayFields(form);
        // Tanggal yang baru separuh diketik belum benar; pesannya muncul setelah isiannya ditinggalkan
        if (isPlayField(e.target) && errors[e.target.name]) return;
        showPlayErrors(form, errors);
        game = Storage.updateGameInCollection(game.id, {
            status: form.elements.status.value,
            rating: parseInt(form.elements.rating.value, 10),
            favorite: form.favorite.checked,
            tags: readTags(form),
            ...values
        });
        if (e.target.name === 'newTag') {
            document.getElementById('detail-tags').innerHTML = tagField(game);
            form.elements.newTag.focus();
        }
        renderCase();
        Toast.success('Perubahan disimpan.', 1800);
    });
    form.addEventListener('focusout', (e) => {
        if (!isPlayField(e.target)) return;
        const { errors } = readPlayFields(form);
        showPlayErrors(form, errors);
        if (!errors[e.target.name]) e.target.value = game[e.target.name] || ''; // tampilkan angka yang sudah dibulatkan
    });

    notesForm.addEventListener('input', () => {
        saveNotes.disabled = notesForm.notes.value.trim() === (game.notes || '');
    });
    notesForm.addEventListener('submit', (e) => {
        e.preventDefault();
        game = Storage.updateGameInCollection(game.id, { notes: notesForm.notes.value.trim() });
        saveNotes.disabled = true;
        Toast.success('Catatan disimpan.');
    });
    window.addEventListener('beforeunload', (e) => {
        if (!saveNotes.disabled) e.preventDefault();
    });

    document.getElementById('btn-delete').addEventListener('click', () => confirmDelete(game, () => {
        saveNotes.disabled = true; // jangan tahan perpindahan halaman
        window.location.replace('library.html');
    }));

    function renderCase() {
        const status = statusOf(game.status);
        const caseEl = document.getElementById('detail-case');
        const band = `<span class="case-band" data-status="${status.value}">${icon(status.icon)}${status.label}</span>`;
        const currentBand = caseEl.querySelector('.case-band');
        if (currentBand) currentBand.outerHTML = band;
        else caseEl.innerHTML = band + art(game.title, game.coverImage, 640, { eager: true });
    }

    function renderFacts(facts) {
        factsEl.innerHTML = Object.entries(facts)
            .filter(([, values]) => values.length)
            .map(([label, values]) => `<div><dt>${label}</dt><dd>${esc(values.join(', '))}</dd></div>`).join('');
    }

    async function loadRawg() {
        try {
            const details = await Api.getGameDetails(game.rawgId);
            const names = (list) => (list || []).map(item => item.name);
            renderDescription(details.description_raw);
            renderFacts({
                Pengembang: names(details.developers),
                Penerbit: names(details.publishers),
                Genre: names(details.genres),
                Platform: (details.platforms || []).map(item => item.platform.name)
            });
        } catch (error) {
            console.error(error);
            descEl.innerHTML = `<p class="muted">Info dari RAWG gagal dimuat. Data di rak kamu tetap aman.</p>
                <button type="button" class="btn btn-small">Coba lagi</button>`;
            descEl.querySelector('button').addEventListener('click', loadRawg, { once: true });
            return;
        }

        try {
            renderShots(await Api.getScreenshots(game.rawgId));
        } catch (error) {
            console.error(error); // screenshot hanya pelengkap
        }
    }

    function renderDescription(text) {
        if (!text) {
            descEl.innerHTML = '<p class="muted">RAWG belum punya deskripsi untuk game ini.</p>';
            return;
        }
        // Deskripsi RAWG berbahasa Inggris
        descEl.innerHTML = '<p lang="en" class="is-clamped"></p><button type="button" class="btn btn-small" aria-expanded="false">Baca selengkapnya</button>';
        const [paragraph, button] = descEl.children;
        paragraph.textContent = text.replace(/^#+\s*/gm, ''); // buang tanda judul Markdown
        button.hidden = paragraph.scrollHeight <= paragraph.clientHeight + 4;
        button.addEventListener('click', () => {
            const clamped = paragraph.classList.toggle('is-clamped');
            button.textContent = clamped ? 'Baca selengkapnya' : 'Ringkas';
            button.setAttribute('aria-expanded', String(!clamped));
        });
    }

    function renderShots(shots) {
        if (shots.length === 0) return;
        document.getElementById('detail-shots').innerHTML = shots
            .map((url, index) => `<li><img src="${esc(thumb(url, 640))}" alt="Screenshot ${index + 1} ${esc(game.title)}" loading="lazy"></li>`).join('');
        document.getElementById('shots-section').hidden = false;
    }
}

function showMissing() {
    document.getElementById('main').innerHTML = `
        <div class="empty">
            <h1>Game tidak ada di rak</h1>
            <p>Game ini mungkin sudah dihapus, atau tautannya salah.</p>
            <a class="btn btn-primary" href="library.html">Buka rak</a>
        </div>`;
}
