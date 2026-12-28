/* assets/js/components/steamImport.js — dialog impor dari Steam: isi profil, pilih game, lalu hasilnya */
import { Storage } from '../storage.js';
import { STATUSES } from '../status.js';
import { formatHours } from '../playlog.js';
import { MAX_IMPORT, compareShelf, fetchLibrary, matchGames, mergeShelf, parseProfile } from '../steam.js';
import { esc, setFieldError, setupForm } from '../ui.js';
import { Modal } from './modal.js';

const PROFILE_FORM = `
    <form novalidate>
        <div class="dialog-body">
            <div class="field">
                <label for="steam-user">Tautan profil atau ID Steam</label>
                <input type="text" id="steam-user" autocomplete="off" autocapitalize="none" spellcheck="false"
                    placeholder="steamcommunity.com/id/nama" aria-describedby="steam-user-error steam-user-hint">
                <p class="field-error" id="steam-user-error"></p>
            </div>
            <p class="muted" id="steam-user-hint">Profil dan “Detail game” di pengaturan privasi Steam harus Publik. GameVault tidak meminta kata sandi Steam.</p>
        </div>
        <div class="dialog-foot">
            <button type="button" class="btn" data-close>Batal</button>
            <button type="submit" class="btn btn-primary">Ambil daftar game</button>
        </div>
    </form>`;

const row = (game, index, isChecked) => `
    <li>
        <label class="steam-game">
            <input type="checkbox" name="game" value="${index}" ${isChecked ? 'checked' : ''}>
            <span><b>${esc(game.name)}</b><span class="muted">${game.hours ? formatHours(game.hours) : 'Belum dimainkan'}</span></span>
        </label>
        <select class="input" data-status="${index}" aria-label="Status ${esc(game.name)}">
            ${STATUSES.map(status => `<option value="${status.value}" ${status.value === game.status ? 'selected' : ''}>${status.label}</option>`).join('')}
        </select>
    </li>`;

const names = (title, list) => (list.length ? `
    <p class="steam-names"><b>${title}</b></p>
    <ul class="steam-missing">${list.map(name => `<li>${esc(name)}</li>`).join('')}</ul>` : '');

export const SteamImport = {
    open(userId, onDone) {
        const dialog = Modal.open({ title: 'Impor dari Steam', body: `<div data-step>${PROFILE_FORM}</div>` });
        const step = dialog.querySelector('[data-step]');
        const input = step.querySelector('#steam-user');
        input.focus();

        setupForm(step.querySelector('form'), () => [
            [input, parseProfile(input.value) ? '' : 'Isi tautan profil, nama di tautan itu, atau SteamID 17 angka.']
        ], async () => {
            const submit = step.querySelector('[type="submit"]');
            submit.textContent = 'Mengambil…';
            try {
                const library = await fetchLibrary(parseProfile(input.value));
                showGames(library);
            } catch (error) {
                console.error(error);
                submit.textContent = 'Ambil daftar game';
                setFieldError(input, error.message);
                input.focus();
            }
        });

        function showGames(library) {
            const { fresh, updates } = compareShelf(library, Storage.getUserCollection(userId));
            if (!fresh.length && !updates.length) {
                showResult(library.length ? 'Semua game Steam kamu sudah ada di rak.' : 'Profil ini belum punya game.');
                return;
            }
            // Yang sudah pernah dimainkan langsung tercentang
            let quota = MAX_IMPORT;
            step.innerHTML = `
                <form novalidate>
                    <div class="dialog-body">
                        ${fresh.length ? `
                            <p>${fresh.length} game belum ada di rak. Steam tidak mencatat game yang tamat, jadi periksa statusnya.</p>
                            <div class="steam-tools">
                                <p class="muted" data-count role="status"></p>
                                <button type="button" class="btn btn-small" data-all></button>
                            </div>
                            <ul class="steam-list">${fresh.map((game, index) => row(game, index, game.hours > 0 && quota-- > 0)).join('')}</ul>` : '<p>Semua game Steam kamu sudah ada di rak.</p>'}
                        ${updates.length ? `
                            <label class="check steam-hours">
                                <input type="checkbox" name="hours" checked>
                                <span>Perbarui jam main ${updates.length} game yang sudah di rak</span>
                            </label>` : ''}
                    </div>
                    <div class="dialog-foot">
                        <button type="button" class="btn" data-close>Batal</button>
                        <button type="submit" class="btn btn-primary">Impor</button>
                    </div>
                </form>`;
            const form = step.querySelector('form');
            const boxes = [...form.querySelectorAll('[name="game"]')];
            const submit = form.querySelector('[type="submit"]');
            const all = form.querySelector('[data-all]');
            const chosen = () => boxes.filter(box => box.checked);

            const refresh = () => {
                const count = chosen().length;
                if (all) {
                    form.querySelector('[data-count]').textContent = `${count} dipilih${boxes.length > MAX_IMPORT ? `, paling banyak ${MAX_IMPORT} sekali impor` : ''}`;
                    all.textContent = count ? 'Kosongkan pilihan' : 'Pilih semua';
                }
                submit.disabled = count > MAX_IMPORT || (!count && !form.elements.hours?.checked);
            };
            all?.addEventListener('click', () => {
                const isOn = !chosen().length;
                boxes.forEach((box, index) => { box.checked = isOn && index < MAX_IMPORT; });
                refresh();
            });
            form.addEventListener('change', refresh);
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const picked = chosen().map(box => ({ ...fresh[box.value], status: form.querySelector(`[data-status="${box.value}"]`).value }));
                run(picked, form.elements.hours?.checked ? updates : []);
            });
            refresh();
            submit.focus();
        }

        async function run(picked, updates) {
            step.innerHTML = `
                <div class="dialog-body">
                    <p role="status">Mencocokkan dengan RAWG. Biarkan jendela ini terbuka.</p>
                    <progress class="steam-progress" max="${picked.length || 1}" value="0" aria-label="Kemajuan impor"></progress>
                    <p class="muted" data-progress>0 dari ${picked.length} game</p>
                </div>
                <div class="dialog-foot"><button type="button" class="btn" data-close>Batalkan</button></div>`;
            const result = await matchGames(picked, {
                isStopped: () => !dialog.open,
                onProgress: (done) => {
                    step.querySelector('progress').value = done;
                    step.querySelector('[data-progress]').textContent = `${done} dari ${picked.length} game`;
                }
            });
            if (!dialog.open) return; // dibatalkan, rak tidak diubah

            const { added, collections } = mergeShelf(Storage.getCollections(), userId, result.found, updates);
            try {
                Storage.saveCollections(collections);
            } catch (error) {
                console.error(error);
                showResult('Penyimpanan browser penuh. Rak kamu tidak diubah.');
                return;
            }
            const doubles = result.found.length - added;
            showResult([
                `${added} game masuk rak.`,
                updates.length && `Jam main ${updates.length} game diperbarui.`,
                doubles && `${doubles} game sudah ada di rak dengan judul lain, jadi hanya jam mainnya yang diperbarui bila bertambah.`
            ].filter(Boolean).join(' '), names('Tidak ditemukan di RAWG. Coba cari lewat halaman Tambah:', result.notFound)
                + names('RAWG tidak menjawab. Ulangi impor untuk game ini:', result.failed));
            onDone();
        }

        function showResult(message, details = '') {
            step.innerHTML = `
                <div class="dialog-body"><p role="status">${esc(message)}</p>${details}</div>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-close>Tutup</button>
                    <a class="btn btn-primary" href="library.html">Buka rak</a>
                </div>`;
            step.querySelector('.btn-primary').focus();
        }
    }
};
