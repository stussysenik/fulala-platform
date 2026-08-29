#!/usr/bin/env node
/**
 * Expose the local Vite dev server over HTTPS via a Cloudflare quick tunnel so a
 * real phone can scan a printed QR and drive the full order loop against your
 * local frontend. The Convex backend must be a CLOUD dev deployment (a public
 * *.convex.cloud URL the phone can reach) — see docs/LAUNCH.md.
 *
 *   pnpm dev:tunnel            # tunnels http://localhost:5173
 *   pnpm dev:tunnel 4173       # tunnels a different port (e.g. `vite preview`)
 *
 * Quick tunnels are anonymous + ephemeral (no Cloudflare login). The URL changes
 * every run; vite.config.ts allows `*.trycloudflare.com` so the host isn't blocked.
 * QR codes auto-encode this origin: open the printed `/admin/seating` page THROUGH
 * the tunnel URL and every code points back at the tunnel (location.origin fallback).
 */
import { spawn } from 'node:child_process';

const PORT = process.argv[2] || '5173';
const TARGET = `http://localhost:${PORT}`;
// Exclude api.trycloudflare.com (the control-plane host that appears in ToS and
// error lines) so a failed request can't be mistaken for a live tunnel URL.
const URL_RE = /(https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com)/i;

let announced = false;

function banner(url) {
  const line = '─'.repeat(url.length + 22);
  console.log(`\n┌${line}┐`);
  console.log(`│  📱 Phone-test tunnel is LIVE                      `);
  console.log(`│                                                   `);
  console.log(`│  Scan / open on phone : ${url}`);
  console.log(`│  Print QR codes from  : ${url}/admin/seating`);
  console.log(`│  Live kitchen board   : ${url}/admin/board`);
  console.log(`│                                                   `);
  console.log(`│  ⚠  PUBLIC_CONVEX_URL must be a *.convex.cloud dev`);
  console.log(`│     deployment — a phone cannot reach 127.0.0.1.  `);
  console.log(`└${line}┘\n`);
}

function onChunk(buf) {
  const text = buf.toString();
  process.stderr.write(text);
  if (!announced) {
    const m = text.match(URL_RE);
    if (m) {
      announced = true;
      banner(m[1]);
    }
  }
}

const cf = spawn('cloudflared', ['tunnel', '--url', TARGET], {
  stdio: ['ignore', 'pipe', 'pipe']
});

cf.stdout.on('data', onChunk);
cf.stderr.on('data', onChunk);

cf.on('error', (err) => {
  if (err.code === 'ENOENT') {
    console.error(
      '\n✗ `cloudflared` not found. Install it:\n    brew install cloudflared\n'
    );
  } else {
    console.error('\n✗ cloudflared failed:', err.message);
  }
  process.exit(1);
});

cf.on('exit', (code) => process.exit(code ?? 0));

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => cf.kill(sig));
}
