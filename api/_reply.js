/* api/_reply.js — bentuk jawaban semua perantara. Nama berawalan "_" tidak dijadikan alamat oleh Vercel. */

export const reply = (status, data, cache = 'no-store') => new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache }
});

export const fail = (status, error) => reply(status, { error });
