/* assets/js/components/yearRecap.js — gambar rangkuman satu tahun untuk disimpan atau dibagikan */
import { Modal } from './modal.js';
import { Toast } from './toast.js';
import { icon } from '../icons.js';
import { thumb } from '../ui.js';
import { formatHours } from '../playlog.js';
import { recapOf } from '../stats.js';

const WIDTH = 1080;
const HEIGHT = 1350;
const EDGE = 72;
const INNER = WIDTH - EDGE * 2;
const MAX_COVERS = 8;
const SHELF = { top: 430, height: 520, board: 26, gap: 24 };

// Selalu memakai warna gelap dari variables.css, supaya gambarnya sama di semua tema
const COLOR = {
    wall: '#1c1f22', panel: '#33383d', ink: '#f2f3f1', muted: '#b7bdc1',
    accent: '#f6c919', ledgeTop: '#6a7279', ledgeFront: '#3f454b'
};
const font = (weight, size, stretch = 'condensed') => `${stretch} ${weight} ${size}px Archivo, 'Segoe UI', sans-serif`;

export const YearRecap = {
    open({ games, year, target, username }) {
        const recap = recapOf(games, year);
        const dialog = Modal.open({
            title: `Rangkuman ${year}`,
            body: `
                <div class="dialog-body recap" aria-live="polite"><p class="muted">Menyusun gambar…</p></div>
                <div class="dialog-foot">
                    <button type="button" class="btn" data-share hidden>${icon('upload')}Bagikan</button>
                    <button type="button" class="btn btn-primary" data-save disabled>${icon('download')}Simpan gambar</button>
                </div>`
        });
        const saveBtn = dialog.querySelector('[data-save]');
        const shareBtn = dialog.querySelector('[data-share]');

        drawRecap({ ...recap, year, username, reached: target > 0 && recap.list.length >= target ? target : 0 })
            .then(blob => {
                const file = new File([blob], `gamevault-${year}.jpg`, { type: blob.type });
                const url = URL.createObjectURL(file);
                const image = new Image();
                image.src = url;
                image.alt = describe(recap, year);
                dialog.querySelector('.recap').replaceChildren(image);
                dialog.addEventListener('close', () => URL.revokeObjectURL(url));

                saveBtn.disabled = false;
                saveBtn.addEventListener('click', () => {
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = file.name;
                    link.click();
                    Toast.success('Gambar rangkuman disimpan.');
                });

                shareBtn.hidden = !navigator.canShare?.({ files: [file] });
                shareBtn.addEventListener('click', () => {
                    navigator.share({ files: [file] }).catch(error => {
                        if (error.name === 'AbortError') return; // pengguna batal membagikan
                        console.error(error);
                        Toast.error('Gambar tidak bisa dibagikan dari sini. Simpan dulu, lalu kirim filenya.');
                    });
                });
            })
            .catch(error => {
                console.error(error);
                dialog.querySelector('.recap').innerHTML = '<p>Gambar gagal dibuat. Tutup dialog ini, lalu coba lagi.</p>';
            });
    }
};

/** Isi gambar dalam bentuk teks, untuk pembaca layar */
function describe({ list, hours, genre, best }, year) {
    return [`${list.length} game tamat pada ${year}: ${list.map(game => game.title).join(', ')}`,
        hours && `total ${formatHours(hours)}`, genre && `genre terbanyak ${genre}`,
        best && `nilai tertinggi ${best.title}`].filter(Boolean).join('; ');
}

async function drawRecap({ list, hours, genre, best, year, username, reached }) {
    const shown = list.slice(0, MAX_COVERS);
    const texts = [username, year, ...list.map(game => game.title)].join('');
    const [covers] = await Promise.all([
        Promise.all(shown.map(game => loadCover(game.coverImage, shown.length > 3 ? 640 : 1280))),
        document.fonts.load(font(800, 60), texts),
        document.fonts.load(font(600, 30, 'normal'), texts)
    ]);

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = COLOR.wall;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    drawHeader(ctx, list.length, year, reached);
    drawShelf(ctx, shown, covers);
    if (list.length > shown.length) {
        text(ctx, `dan ${list.length - shown.length} game lainnya`, WIDTH - EDGE, 1014, { font: font(600, 28, 'normal'), color: COLOR.muted, align: 'right' });
    }
    drawFacts(ctx, [
        hours && ['Jam main', formatHours(hours), 0.9],
        genre && ['Genre terbanyak', genre, 1.1],
        best && ['Nilai tertinggi', best.title, 1.5]
    ].filter(Boolean));
    drawFooter(ctx, username);

    return new Promise((resolve, reject) => {
        canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Canvas kosong'))), 'image/jpeg', 0.92);
    });
}

/** Angka besar di kiri, keterangannya dua baris di kanan */
function drawHeader(ctx, count, year, reached) {
    text(ctx, count, EDGE - 6, 330, { font: font(800, count > 99 ? 230 : 340), color: COLOR.accent });
    const left = EDGE + ctx.measureText(count).width + 28;
    text(ctx, 'game tamat', left, 214, { font: font(800, 116) });
    text(ctx, `di ${year}`, left, 330, { font: font(800, 116) });
    if (reached) text(ctx, `Target ${reached} game tercapai`, EDGE, 392, { font: font(600, 32, 'normal'), color: COLOR.muted });
}

/** Sampul memenuhi lebar rak: satu papan sampai tiga game, dua papan bila lebih */
function drawShelf(ctx, games, covers) {
    const { top, height, board, gap } = SHELF;
    const rows = games.length > 3 ? 2 : 1;
    const perRow = Math.ceil(games.length / rows);
    const rowHeight = height / rows;
    const coverHeight = rowHeight - board - (rows > 1 ? gap : 0);

    for (let row = 0; row < rows; row++) {
        const items = games.slice(row * perRow, (row + 1) * perRow);
        const width = (INNER - gap * (items.length - 1)) / items.length;
        const base = top + rowHeight * (row + 1) - board;
        items.forEach((game, index) => {
            drawCover(ctx, game, covers[row * perRow + index], EDGE + index * (width + gap), base - coverHeight, width, coverHeight);
        });
        ctx.fillStyle = COLOR.ledgeFront;
        ctx.fillRect(0, base, WIDTH, board);
        ctx.fillStyle = COLOR.ledgeTop;
        ctx.fillRect(0, base, WIDTH, 6);
    }
}

function drawCover(ctx, game, image, x, y, width, height) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, [6, 10, 0, 0]);
    ctx.clip();
    ctx.fillStyle = COLOR.panel;
    ctx.fillRect(x, y, width, height);
    if (image) {
        const scale = Math.max(width / image.width, height / image.height);
        const cropWidth = width / scale;
        const cropHeight = height / scale;
        ctx.drawImage(image, (image.width - cropWidth) / 2, (image.height - cropHeight) / 2, cropWidth, cropHeight, x, y, width, height);
    } else {
        const lines = wrap(ctx, game.title, font(800, 40), width - 40, 3);
        lines.forEach((line, index) => text(ctx, line, x + 20, y + height - 24 - (lines.length - 1 - index) * 42, { font: font(800, 40) }));
    }
    // Engsel kotak di sisi kiri, sama seperti sampul di rak
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(x, y, 12, height);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(x + 12, y, 2, height);
    ctx.restore();
}

/** Tiap fakta: [label, isi, bagian lebar]; judul game butuh kolom lebih lebar */
function drawFacts(ctx, facts) {
    const gap = 40;
    const unit = (INNER - gap * (facts.length - 1)) / facts.reduce((total, [, , share]) => total + share, 0);
    let x = EDGE;
    facts.forEach(([label, value, share]) => {
        const width = unit * share;
        text(ctx, label, x, 1078, { font: font(600, 28, 'normal'), color: COLOR.muted });
        wrap(ctx, value, font(800, 56), width, 2).forEach((line, row) => text(ctx, line, x, 1138 + row * 58, { font: font(800, 56) }));
        x += width + gap;
    });
}

function drawFooter(ctx, username) {
    // Gambar buku yang sama dengan favicon.svg
    ctx.save();
    ctx.translate(EDGE - 5, 1240);
    ctx.scale(1.9, 1.9);
    ctx.fillStyle = COLOR.ink;
    ctx.fill(new Path2D('M4 5h4.6v16H4zM15.8 6.6l4.2-1.2 4 15-4.2 1.2zM3 21.6h22v2H3z'));
    ctx.fillStyle = COLOR.accent;
    ctx.fillRect(9.8, 5, 4.6, 16);
    ctx.restore();
    text(ctx, 'GameVault', EDGE + 60, 1282, { font: font(800, 40, 'semi-condensed') });
    const [name] = wrap(ctx, `Rak ${username}`, font(600, 30, 'normal'), INNER / 2, 1);
    text(ctx, name, WIDTH - EDGE, 1282, { font: font(600, 30, 'normal'), color: COLOR.muted, align: 'right' });
}

function text(ctx, value, x, y, { font: style, color = COLOR.ink, align = 'left' }) {
    ctx.font = style;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
}

/** Pecah teks menjadi paling banyak maxLines baris; sisanya diganti elipsis */
function wrap(ctx, value, style, width, maxLines) {
    ctx.font = style;
    const fits = (line) => ctx.measureText(line).width <= width;
    const lines = [''];
    for (const word of value.split(/\s+/)) {
        const line = `${lines.at(-1)} ${word}`.trim();
        if (fits(line) || !lines.at(-1)) lines[lines.length - 1] = line;
        else lines.push(word);
    }
    return lines.slice(0, maxLines).map((line, index) => {
        const isCut = index === maxLines - 1 && lines.length > maxLines;
        if (!isCut && fits(line)) return line;
        let part = line;
        while (part && !fits(`${part}…`)) part = part.slice(0, -1);
        return `${part.trim()}…`;
    });
}

/** Diambil lewat fetch supaya canvas tetap boleh disimpan. Mengembalikan null bila gagal. */
async function loadCover(url, width) {
    if (!url) return null;
    for (const source of new Set([thumb(url, width), url])) {
        try {
            const response = await fetch(source);
            if (response.ok) return await createImageBitmap(await response.blob());
        } catch (error) { /* coba ukuran aslinya, lalu pakai judul sebagai pengganti */ }
    }
    return null;
}
