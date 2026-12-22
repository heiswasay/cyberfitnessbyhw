// Download the subscriber list as CSV: /api/subscribers?key=SUBSCRIBERS_KEY
import { list } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const key = new URL(req.url, 'http://x').searchParams.get('key') || '';
  if (!process.env.SUBSCRIBERS_KEY || !same(key, process.env.SUBSCRIBERS_KEY)) { res.statusCode = 401; return res.end('Unauthorized'); }
  const rows = [];
  let cursor;
  do {
    const r = await list({ prefix: 'subscribers/', cursor, limit: 1000 });
    for (const b of r.blobs) {
      const id = b.pathname.replace(/^subscribers\//, '').replace(/\.json$/, '');
      let email = '';
      try { email = Buffer.from(id, 'base64url').toString('utf8'); } catch {}
      if (email) rows.push([email, new Date(b.uploadedAt).toISOString().slice(0, 10)]);
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  rows.sort((a, b) => (a[1] < b[1] ? 1 : -1));
  const csv = 'email,signed_up\n' + rows.map(r => r.map(v => '"' + v.replace(/"/g, '""') + '"').join(',')).join('\n') + '\n';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="cyber-fitness-subscribers.csv"');
  res.end(csv);
}
