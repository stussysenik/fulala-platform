#!/usr/bin/env node

/**
 * Build-time environment validation
 * Ensures required environment variables are set before building
 *
 * Checks both process.env and .env.local file for local development
 */

const fs = require('fs');
const path = require('path');

// Hard-required vars (must be present as-is).
const required = [];

// "One of" groups: at least one var in each group must be set.
// The Convex client (src/lib/convex/index.ts) reads VITE_CONVEX_URL || PUBLIC_CONVEX_URL,
// and `convex dev` writes PUBLIC_CONVEX_URL — so accept either.
const requiredOneOf = [['VITE_CONVEX_URL', 'PUBLIC_CONVEX_URL']];

// Load .env.local if it exists (for local development)
const envLocalPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && !process.env[key]) {
        process.env[key] = valueParts.join('=');
      }
    }
  });
}

const missing = required.filter(key => !process.env[key]);
const missingGroups = requiredOneOf.filter(group => !group.some(key => process.env[key]));

if (missing.length > 0 || missingGroups.length > 0) {
  console.error('❌ Missing required environment variables:');
  missing.forEach(key => console.error(`   - ${key}`));
  missingGroups.forEach(group => console.error(`   - one of: ${group.join(' or ')}`));
  console.error('\nFor Vercel: Add these in Project Settings → Environment Variables');
  console.error('For local: Add to .env.local file');
  process.exit(1);
}

console.log('✓ All required environment variables are set');
