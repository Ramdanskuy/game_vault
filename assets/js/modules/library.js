/* assets/js/modules/library.js */
import { Auth } from '../auth.js';
import { Storage } from '../storage.js';
import { STATUSES } from '../status.js';
import { icon } from '../icons.js';
import { MAX_TAG_LENGTH, allTags, hasTag, joinTags, renameTag } from '../tags.js';
import { esc, listOf, setFieldError } from '../ui.js';
import { GameCard } from '../components/gameCard.js';
import { createGameActions } from '../components/gameActions.js';
import { Modal } from '../components/modal.js';
import { Toast } from '../components/toast.js';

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

    document.getElementById('btn-tag-rename').addEventListener('click', editTag);
    document.getElementById('btn-tag-remove').addEventListener('click', () => {
        const tag = form.tag.value;
        Modal.confirm({
            title: 'Hapus koleksi?',
            message: `Koleksi ${tag} dihapus. Semua gamenya tetap ada di rak.`,
            confirmText: 'Hapus koleksi',
            isDanger: true,
            onConfirm: () => {
                renameTag(currentUser.id, tag, '');
                render();
                Toast.success(`Koleksi ${tag} dihapus.`);
            }
        });
    });

    render();

    function editTag() {
        const tag = form.tag.value;
        const dialog = Modal.open({
            title: 'Ganti nama koleksi',
            body: `<form novalidate>
                <div class="dialog-body">
                    <div class="field">
                        <label for="tag-input">Nama koleksi</label>
                        <input id="tag-input" type="text" maxlength="${MAX_TAG_LENGTH}" value="${esc(tag)}" autocomplete="off" aria-describedby="tag-input-error">
                        <p class="field-error" id="tag-input-error"></p>
                    </div>
                </div>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-close>Batal</button>
                    <button type="submit" class="btn btn-primary">Simpan</button>
                </div>
            </form>`
        });
        const input = dialog.querySelector('#tag-input');
        input.select();
        dialog.querySelector('form').addEventListener('submit', (e) => {
            e.preventDefault();
            // Koma memisahkan nama koleksi, jadi tidak bisa menjadi bagian dari nama
            const name = joinTags([input.value.replaceAll(',', ' ')], allTags(Storage.getUserCollection(currentUser.id)).filter(item => item !== tag));
            if (!name) {
                setFieldError(input, 'Isi nama koleksinya.');
                input.focus();
                return;
            }
            renameTag(currentUser.id, tag, name);
            dialog.close();
            render();
            form.tag.value = name;
            render();
            Toast.success(`Koleksi ${tag} berganti nama menjadi ${name}.`);
        });
    }

    function render() {
        const collection = Storage.getUserCollection(currentUser.id);
        fillSelect(form.genre, 'Semua genre', collection.flatMap(game => listOf(game.genres)));
        fillSelect(form.platform, 'Semua platform', collection.flatMap(game => listOf(game.platforms)));

        fillSelect(form.tag, 'Semua koleksi', allTags(collection));
        form.tag.hidden = form.tag.options.length === 1;
        document.getElementById('tag-manage').hidden = !form.tag.value;
        document.getElementById('tag-name').textContent = form.tag.value;

        const query = form.q.value.trim().toLowerCase();
        const matches = collection.filter(game =>
            game.title.toLowerCase().includes(query)
            && (!form.genre.value || listOf(game.genres).includes(form.genre.value))
            && (!form.platform.value || listOf(game.platforms).includes(form.platform.value))
            && (!form.tag.value || hasTag(game, form.tag.value))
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
