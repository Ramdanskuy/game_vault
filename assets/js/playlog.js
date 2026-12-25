/* assets/js/playlog.js — catatan main: tanggal mulai, tanggal tamat, dan jam main.
   Dipakai di dialog tambah/sunting dan di halaman detail. */
import { esc, setFieldError } from './ui.js';

export const MAX_HOURS = 99999;
const FIELDS = ['startedAt', 'finishedAt', 'hours'];

/** Tanggal hari ini menurut jam perangkat, format 2026-12-25 */
export const today = () => new Date().toLocaleDateString('sv');

export const formatHours = (hours) => `${Number(hours).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam`;

/** Tanggal yang ikut terisi saat status game di rak diganti. Tanggal yang sudah ada tidak diubah. */
export function datesForStatus(game, status) {
    if (status === 'Playing' && !game.startedAt) return { startedAt: today() };
    if (status === 'Completed' && !game.finishedAt) return { finishedAt: today() };
    return {};
}

/** Isian yang tidak sesuai status disembunyikan lewat CSS (forms.css) */
export function playFields(game) {
    const field = (name, label, attributes) => `
        <div class="field" data-play="${name}">
            <label for="play-${name}">${label}</label>
            <input id="play-${name}" name="${name}" value="${esc(game[name] || '')}" ${attributes} aria-describedby="play-${name}-error">
            <p class="field-error" id="play-${name}-error"></p>
        </div>`;
    const date = `type="date" min="1970-01-01" max="${today()}"`;
    return `<div class="play-fields">
        ${field('startedAt', 'Mulai main', date)}
        ${field('finishedAt', 'Tanggal tamat', date)}
        ${field('hours', 'Jam main', `type="number" min="0" max="${MAX_HOURS}" step="any" inputmode="decimal" placeholder="0"`)}
    </div>`;
}

export const isPlayField = (input) => FIELDS.includes(input.name);

/** Isi tanggal di form saat status baru dipilih, supaya terlihat dan bisa dikoreksi */
export function suggestDates(form, game) {
    const status = form.elements.status.value;
    if (status === game.status) return;
    Object.entries(datesForStatus(game, status)).forEach(([name, value]) => {
        if (!form.elements[name].value) form.elements[name].value = value;
    });
}

/** Mengembalikan { values, errors }. Isian yang sedang disembunyikan tidak ikut dibaca. */
export function readPlayFields(form) {
    const { status, startedAt, finishedAt, hours } = form.elements;
    const values = {};
    const errors = {};
    if (status.value === 'Wishlist') return { values, errors };

    const invalidDate = 'Isi tanggal yang benar, paling lambat hari ini.';
    if (startedAt.validity.valid) values.startedAt = startedAt.value;
    else errors.startedAt = invalidDate;

    if (status.value === 'Completed') {
        if (!finishedAt.validity.valid) errors.finishedAt = invalidDate;
        else if (finishedAt.value && startedAt.value > finishedAt.value) errors.finishedAt = 'Tanggal tamat lebih awal dari tanggal mulai.';
        else values.finishedAt = finishedAt.value;
    }

    if (hours.validity.valid) values.hours = Math.round(Number(hours.value) * 10) / 10;
    else errors.hours = `Isi angka 0 sampai ${MAX_HOURS.toLocaleString('id-ID')}.`;
    return { values, errors };
}

/** Tampilkan pesan error. Mengembalikan input pertama yang salah, atau undefined. */
export function showPlayErrors(form, errors) {
    FIELDS.forEach(name => setFieldError(form.elements[name], errors[name]));
    const first = FIELDS.find(name => errors[name]);
    return first && form.elements[first];
}
