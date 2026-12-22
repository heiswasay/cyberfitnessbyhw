// Saves a newsletter email to the private Vercel Blob store (one file per email, so repeats don't duplicate).
import { put } from '@vercel/blob';

const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { return {}; }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(JSON.stringify({ ok: false })); }
  const body = await readBody(req);
  if (body.website) { res.statusCode = 200; return res.end(JSON.stringify({ ok: true })); } // honeypot
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  if (!EMAIL.test(email)) { res.statusCode = 400; return res.end(JSON.stringify({ ok: false, error: 'invalid_email' })); }
  const record = {
    email,
    page: String(body.page || '').slice(0, 120),
    country: String(req.headers['x-vercel-ip-country'] || ''),
    at: new Date().toISOString()
  };
  const id = Buffer.from(email).toString('base64url');
  try {
    await put(`subscribers/${id}.json`, JSON.stringify(record), {
      access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json'
    });
  } catch (e) {
    console.error('subscribe failed', e && e.message);
    res.statusCode = 500; return res.end(JSON.stringify({ ok: false }));
  }
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ok: true }));
}
