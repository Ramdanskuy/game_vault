import './browser.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { datesForStatus, formatHours, readPlayFields, today } from '../assets/js/playlog.js';

const input = (value = '', valid = true) => ({ value, validity: { valid } });
const read = (status, startedAt = input(), finishedAt = input(), hours = input()) =>
    readPlayFields({ elements: { status: { value: status }, startedAt, finishedAt, hours } });

test('tanggal terisi saat status diganti, tanpa menimpa yang sudah ada', () => {
    assert.deepEqual(datesForStatus({}, 'Playing'), { startedAt: today() });
    assert.deepEqual(datesForStatus({}, 'Completed'), { finishedAt: today() });
    assert.deepEqual(datesForStatus({ finishedAt: '2026-01-01' }, 'Completed'), {});
    assert.deepEqual(datesForStatus({}, 'Wishlist'), {});
});

test('tanggal tamat tidak boleh sebelum tanggal mulai', () => {
    const { values, errors } = read('Completed', input('2026-02-01'), input('2026-01-01'));
    assert.match(errors.finishedAt, /lebih awal/);
    assert.equal(values.finishedAt, undefined);
});

test('isian yang salah diberi pesan, isian tersembunyi tidak dibaca', () => {
    assert.ok(read('Playing', input('', false)).errors.startedAt);
    assert.ok(read('Playing', input(), input(), input('-1', false)).errors.hours);
    assert.deepEqual(read('Wishlist', input('', false)), { values: {}, errors: {} });
});

test('jam main dibulatkan satu angka di belakang koma', () => {
    assert.equal(read('Playing', input(), input(), input('12.34')).values.hours, 12.3);
    assert.equal(formatHours(1234.5), '1.234,5 jam');
});
