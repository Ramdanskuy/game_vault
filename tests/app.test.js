import './browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { pickRandom } from '../assets/js/components/gamePicker.js';
import { esc, listOf, thumb } from '../assets/js/ui.js';

const ROOT = new URL('../', import.meta.url);
const read = (file) => readFileSync(new URL(file, ROOT), 'utf8');
const exists = (file) => existsSync(new URL(file, ROOT));
const PAGES = readdirSync(ROOT).filter(file => file.endsWith('.html'));

test('teks dari pengguna aman dimasukkan ke HTML', () => {
    assert.equal(esc(`<img onerror="x('&')">`), '&lt;img onerror=&quot;x(&#39;&amp;&#39;)&quot;&gt;');
    assert.equal(esc(null), '');
});

test('alamat gambar kecil dan daftar genre', () => {
    assert.equal(thumb('https://media.rawg.io/media/games/a/b.jpg', 420), 'https://media.rawg.io/media/resize/420/-/games/a/b.jpg');
    assert.equal(thumb('https://contoh.com/a.jpg', 420), 'https://contoh.com/a.jpg');
    assert.deepEqual(listOf('RPG, N/A, , Action'), ['RPG', 'Action']);
});

test('Pilihkan game tidak mengulang selama ada pilihan lain', () => {
    const [a, b] = [{ id: 1 }, { id: 2 }];
    for (let i = 0; i < 50; i++) assert.equal(pickRandom([a, b], a), b);
    assert.equal(pickRandom([a], a), a);
});

test('file lokal yang dipakai tiap halaman memang ada', () => {
    for (const page of PAGES) {
        const links = [...read(page).matchAll(/(?:href|src)="(?!https?:|#|data:)([^"?#]+)/g)].map(match => match[1]);
        for (const link of links) assert.ok(exists(link), `${page} memakai ${link}`);
    }
});

test('file yang diimpor tiap modul memang ada', () => {
    const modules = readdirSync(new URL('assets/js/', ROOT), { recursive: true }).map(file => `assets/js/${file.replaceAll('\\', '/')}`).filter(file => file.endsWith('.js'));
    for (const file of modules) {
        for (const [, target] of read(file).matchAll(/^import .*?'(\.[^']+)'/gm)) {
            assert.ok(existsSync(new URL(target, new URL(file, ROOT))), `${file} mengimpor ${target}`);
        }
    }
});

test('daftar file offline di sw.js cocok dengan isi proyek', () => {
    const listed = [...read('sw.js').matchAll(/^ {4}'([^']+)'/gm)].map(match => match[1]);
    assert.equal(new Set(listed).size, listed.length, 'ada nama ganda');
    for (const file of listed) assert.ok(exists(file), `${file} terdaftar tetapi tidak ada`);

    const code = readdirSync(new URL('assets/', ROOT), { recursive: true }).map(file => `assets/${file.replaceAll('\\', '/')}`)
        .filter(file => /\.(css|js)$/.test(file) && !file.startsWith('assets/js/config'));
    for (const file of [...PAGES, ...code]) assert.ok(listed.includes(file), `${file} belum terdaftar`);
});

test('ikon di manifest.json memang ada', () => {
    for (const { src } of JSON.parse(read('manifest.json')).icons) assert.ok(exists(src), src);
});
