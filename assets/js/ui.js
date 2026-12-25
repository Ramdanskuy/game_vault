/* assets/js/ui.js — helper tampilan yang dipakai semua halaman */

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Wajib dipakai untuk setiap data yang masuk ke template HTML */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, char => ENTITIES[char]);

/** Versi kecil gambar RAWG. Lebar yang tersedia: 200, 420, 640, 1280 */
export const thumb = (url, width) =>
    String(url || '').replace(/^(https:\/\/media\.rawg\.io\/media)\/(games|screenshots)\//, `$1/resize/${width}/-/$2/`);

/**
 * Gambar game. Judul selalu tercetak di belakang gambar, jadi saat gambar
 * belum dimuat atau rusak, kotaknya tetap terbaca.
 */
export function art(title, url, width = 420, { eager = false } = {}) {
    const usable = url && !url.includes('placehold');
    return `<span class="art">
        <span class="art-title" aria-hidden="true">${esc(title)}</span>
        ${usable ? `<img src="${esc(thumb(url, width))}" data-full="${esc(url)}" alt="" ${eager ? '' : 'loading="lazy"'} decoding="async">` : ''}
    </span>`;
}

document.addEventListener('error', (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || !img.closest('.art')) return;
    const full = img.dataset.full;
    if (full && img.src !== full) {
        delete img.dataset.full;
        img.src = full;
    } else {
        img.remove();
    }
}, true);

export function formatDate(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const yearOf = (value) => (/^\d{4}/.exec(value || '') || [''])[0];

/** Data lama menyimpan "N/A" untuk nilai kosong */
export const listOf = (value) => String(value || '').split(',').map(item => item.trim()).filter(item => item && item !== 'N/A');

export function setFieldError(groupOrInput, message) {
    const group = groupOrInput.closest('.field');
    const output = group.querySelector('.field-error');
    const input = group.querySelector('input, textarea');
    group.classList.toggle('has-error', Boolean(message));
    output.textContent = message || '';
    input.setAttribute('aria-invalid', message ? 'true' : 'false');
}

export function clearFieldErrors(form) {
    form.querySelectorAll('.field.has-error input, .field.has-error textarea').forEach(input => setFieldError(input, ''));
}

/** validate() mengembalikan daftar [input, pesanError]; onValid (boleh async) dipanggil bila semuanya lolos */
export function setupForm(form, validate, onValid) {
    const submit = form.querySelector('[type="submit"]');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearFieldErrors(form);
        const invalid = validate().filter(([, message]) => message);
        invalid.forEach(([input, message]) => setFieldError(input, message));
        if (invalid.length) {
            invalid[0][0].focus();
            return;
        }
        submit.disabled = true;
        try {
            await onValid();
        } finally {
            submit.disabled = false;
        }
    });
}
