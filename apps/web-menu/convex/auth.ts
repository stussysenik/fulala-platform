import { v } from "convex/values";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import {
  ATTEMPT_TTL_MS,
  lockoutRemaining,
  recordFailure,
} from "../src/lib/domain/loginThrottle";

// ─── Role model (launch-four-role-ordering) ──────────────────────────────────
// Defined once, in the pure core, so the board's `legalActions` and these guards
// read the same tiers — a role that cannot cancel on screen cannot cancel here.
// Re-exported under the names every Convex file already imports.
import {
  ROLES,
  MANAGER_PLUS,
  WAITER_PLUS,
  KITCHEN_PLUS,
  OWNER_ONLY,
  type Role,
} from "../src/lib/domain/staffActions";
export { ROLES, MANAGER_PLUS, WAITER_PLUS, KITCHEN_PLUS, OWNER_ONLY };
export type { Role };

export const roleValidator = v.union(
  v.literal("owner"),
  v.literal("manager"),
  v.literal("waiter"),
  v.literal("kitchen")
);

// Resolve an adminSessions token → its active user, or null. The single place that
// turns the opaque token into an identity; shared by every guard below.
export async function getUserFromToken(ctx: QueryCtx, token: string | undefined) {
  if (!token) return null;
  const session = await ctx.db
    .query("adminSessions")
    .withIndex("by_token", (q) => q.eq("token", token))
    .first();
  if (!session || session.expiresAt < Date.now()) return null;
  const user = await ctx.db.get(session.userId);
  if (!user || !user.isActive) return null;
  return user;
}

// Authorization boundary: throws unless the token resolves to an active user whose
// role is in `allowed`. Every mutating staff/admin function calls this server-side —
// the real enforcement, never trusting the client UI. Returns the acting user.
export async function requireRole(
  ctx: QueryCtx,
  token: string | undefined,
  allowed: readonly Role[]
) {
  const user = await getUserFromToken(ctx, token);
  if (!user) throw new Error("Unauthorized — please sign in");
  if (!allowed.includes(user.role as Role)) {
    throw new Error(
      `Forbidden — this action requires role: ${allowed.join(" or ")} (you are ${user.role})`
    );
  }
  return user;
}
// ─────────────────────────────────────────────────────────────────────────────

// ─── Password hashing (F4 fix) ───────────────────────────────────────────────
// PBKDF2-HMAC-SHA256: per-user random salt + a high iteration count, derived via
// Web Crypto (`crypto.subtle`), which runs natively in the Convex mutation
// runtime — argon2id/scrypt need a Node/wasm dependency we can't load here.
// This replaces the old unsalted single-round SHA-256 (fast → brute-forceable,
// identical passwords → identical hashes). Stored format is self-describing so
// the iteration count can be raised later without a migration:
//   pbkdf2$<iterations>$<saltBase64>$<hashBase64>
const PBKDF2_ITERATIONS = 210_000; // OWASP 2023 floor for PBKDF2-HMAC-SHA256
const PBKDF2_KEY_BYTES = 32;
const PBKDF2_SALT_BYTES = 16;

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password) as BufferSource,
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: salt as BufferSource, iterations, hash: "SHA-256" },
    key,
    PBKDF2_KEY_BYTES * 8
  );
  return toBase64(new Uint8Array(bits));
}

// Constant-time string compare — never leak match progress via early return.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return result === 0;
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES));
  const hash = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${hash}`;
}

// The pre-F4 scheme — kept only so existing accounts can still authenticate
// once; `login` re-hashes them to PBKDF2 on the next successful sign-in.
async function legacySha256(password: string): Promise<string> {
  const data = new TextEncoder().encode(password + "fulala_salt_2025");
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** A stored hash predating the PBKDF2 upgrade — caller should re-hash on login. */
function isLegacyHash(stored: string): boolean {
  return !stored.startsWith("pbkdf2$");
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (stored.startsWith("pbkdf2$")) {
    const [, iterStr, saltB64, hashB64] = stored.split("$");
    const iterations = Number(iterStr);
    if (!iterations || !saltB64 || !hashB64) return false;
    const computed = await pbkdf2(password, fromBase64(saltB64), iterations);
    return timingSafeEqual(computed, hashB64);
  }
  return timingSafeEqual(await legacySha256(password), stored);
}

// Generate session token
function generateToken(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

const INVALID_CREDENTIALS = "Invalid email or password";

/** Record the failure against this email and return the error to throw. */
async function failedLogin(
  ctx: MutationCtx,
  email: string,
  existing: Doc<"loginAttempts"> | null,
  now: number
): Promise<Error> {
  const next = recordFailure(existing, now);
  if (existing) {
    await ctx.db.patch(existing._id, next);
  } else {
    await ctx.db.insert("loginAttempts", { email, ...next });
  }
  return new Error(INVALID_CREDENTIALS);
}

// Login
export const login = mutation({
  args: {
    email: v.string(),
    password: v.string(),
    userAgent: v.optional(v.string()),
    ipAddress: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const email = args.email.toLowerCase();
    const now = Date.now();

    // Throttle before touching the password: guessing must cost more than one round trip.
    const attempts = await ctx.db
      .query("loginAttempts")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();

    const waitMs = lockoutRemaining(attempts, now);
    if (waitMs > 0) {
      throw new Error(
        `Too many failed attempts. Try again in ${Math.ceil(waitMs / 1000)} seconds.`
      );
    }

    const user = await ctx.db
      .query("adminUsers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();

    // A disabled account answers exactly like a missing one — otherwise the error
    // tells an attacker which emails are real.
    if (!user || !user.isActive) {
      throw await failedLogin(ctx, email, attempts, now);
    }

    // Verify password
    const isValid = await verifyPassword(args.password, user.passwordHash);
    if (!isValid) {
      throw await failedLogin(ctx, email, attempts, now);
    }

    // Correct password — the streak is over.
    if (attempts) await ctx.db.delete(attempts._id);

    // Transparently upgrade a legacy (pre-F4) hash to PBKDF2 now that we hold
    // the plaintext and know it's correct — no separate migration needed.
    if (isLegacyHash(user.passwordHash)) {
      await ctx.db.patch(user._id, {
        passwordHash: await hashPassword(args.password),
      });
    }

    // Create session
    const token = generateToken();
    const expiresAt = now + 7 * 24 * 60 * 60 * 1000; // 7 days

    await ctx.db.insert("adminSessions", {
      userId: user._id,
      token,
      expiresAt,
      createdAt: now,
      userAgent: args.userAgent,
      ipAddress: args.ipAddress,
    });

    // Update last login
    await ctx.db.patch(user._id, { lastLoginAt: now });

    return {
      token,
      expiresAt,
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  },
});

// Logout
export const logout = mutation({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();

    if (session) {
      await ctx.db.delete(session._id);
    }
  },
});

// Validate session and get user
export const validateSession = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();

    if (!session) {
      return null;
    }

    // Check if expired
    if (session.expiresAt < Date.now()) {
      return null;
    }

    // Get user
    const user = await ctx.db.get(session.userId);
    if (!user || !user.isActive) {
      return null;
    }

    return {
      user: {
        id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      session: {
        expiresAt: session.expiresAt,
      },
    };
  },
});

// Get current user from session
export const getCurrentUser = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const session = await ctx.db
      .query("adminSessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();

    if (!session || session.expiresAt < Date.now()) {
      return null;
    }

    const user = await ctx.db.get(session.userId);
    if (!user || !user.isActive) {
      return null;
    }

    return {
      id: user._id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  },
});

// Create admin user — owner-only (manage users/roles). The very first owner is
// bootstrapped via seedAdmin (self-guards on empty table), breaking the chicken-and-egg.
export const createUser = mutation({
  args: {
    token: v.string(),
    email: v.string(),
    password: v.string(),
    name: v.string(),
    role: roleValidator,
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, OWNER_ONLY);
    // Check if email already exists
    const existing = await ctx.db
      .query("adminUsers")
      .withIndex("by_email", (q) => q.eq("email", args.email.toLowerCase()))
      .first();

    if (existing) {
      throw new Error("Email already registered");
    }

    const passwordHash = await hashPassword(args.password);
    const now = Date.now();

    return await ctx.db.insert("adminUsers", {
      email: args.email.toLowerCase(),
      passwordHash,
      name: args.name,
      role: args.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  },
});

// Update user — owner-only.
export const updateUser = mutation({
  args: {
    token: v.string(),
    id: v.id("adminUsers"),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.optional(roleValidator),
    isActive: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, OWNER_ONLY);
    const { token: _token, id, email, ...updates } = args;

    // Check email uniqueness if changing
    if (email) {
      const existing = await ctx.db
        .query("adminUsers")
        .withIndex("by_email", (q) => q.eq("email", email.toLowerCase()))
        .first();

      if (existing && existing._id !== id) {
        throw new Error("Email already in use");
      }
    }

    const filteredUpdates = Object.fromEntries(
      Object.entries(updates).filter(([_, v]) => v !== undefined)
    );

    await ctx.db.patch(id, {
      ...filteredUpdates,
      ...(email && { email: email.toLowerCase() }),
      updatedAt: Date.now(),
    });
  },
});

// Change password
export const changePassword = mutation({
  args: {
    userId: v.id("adminUsers"),
    currentPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.userId);
    if (!user) {
      throw new Error("User not found");
    }

    const isValid = await verifyPassword(args.currentPassword, user.passwordHash);
    if (!isValid) {
      throw new Error("Current password is incorrect");
    }

    const newHash = await hashPassword(args.newPassword);
    await ctx.db.patch(args.userId, {
      passwordHash: newHash,
      updatedAt: Date.now(),
    });

    // Invalidate all sessions except current
    const sessions = await ctx.db
      .query("adminSessions")
      .withIndex("by_user", (q) => q.eq("userId", args.userId))
      .collect();

    for (const session of sessions) {
      await ctx.db.delete(session._id);
    }
  },
});

// List all admin users
export const listUsers = query({
  handler: async (ctx) => {
    const users = await ctx.db.query("adminUsers").collect();
    return users.map((u) => ({
      id: u._id,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
    }));
  },
});

// Delete user — owner-only.
export const deleteUser = mutation({
  args: { token: v.string(), id: v.id("adminUsers") },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, OWNER_ONLY);
    // Delete all sessions
    const sessions = await ctx.db
      .query("adminSessions")
      .withIndex("by_user", (q) => q.eq("userId", args.id))
      .collect();

    for (const session of sessions) {
      await ctx.db.delete(session._id);
    }

    await ctx.db.delete(args.id);
  },
});

// Cleanup expired sessions (can be called periodically)
export const cleanupSessions = mutation({
  handler: async (ctx) => {
    const now = Date.now();
    const expired = await ctx.db
      .query("adminSessions")
      .withIndex("by_expires")
      .filter((q) => q.lt(q.field("expiresAt"), now))
      .collect();

    for (const session of expired) {
      await ctx.db.delete(session._id);
    }

    // Aged-out failure streaks no longer throttle anyone — drop the rows too.
    const stale = await ctx.db
      .query("loginAttempts")
      .withIndex("by_last_failure", (q) => q.lt("lastFailureAt", now - ATTEMPT_TTL_MS))
      .collect();

    for (const row of stale) {
      await ctx.db.delete(row._id);
    }

    return { deleted: expired.length, staleLoginAttempts: stale.length };
  },
});

// Seed initial admin user (for development)
export const seedAdmin = mutation({
  args: {
    email: v.string(),
    password: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    // Only create if no admin users exist
    const existing = await ctx.db.query("adminUsers").first();
    if (existing) {
      return { created: false, message: "Admin user already exists" };
    }

    const passwordHash = await hashPassword(args.password);
    const now = Date.now();

    const userId = await ctx.db.insert("adminUsers", {
      email: args.email.toLowerCase(),
      passwordHash,
      name: args.name,
      role: "owner",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    return { created: true, userId };
  },
});

// Centralized staff credential issuer & rotation tool (D20 compliance: superadmin issues passwords).
export const issueStaffCredential = mutation({
  args: {
    token: v.string(),
    targetUserId: v.optional(v.id("adminUsers")),
    email: v.optional(v.string()),
    name: v.optional(v.string()),
    role: v.optional(roleValidator),
    customPassword: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireRole(ctx, args.token, OWNER_ONLY);
    const now = Date.now();

    // Generate random passphrase if not provided
    const words = ["lotus", "dragon", "bamboo", "dumpling", "crispy", "golden", "steam", "wok", "ginger", "sesame"];
    const w1 = words[Math.floor(Math.random() * words.length)];
    const w2 = words[Math.floor(Math.random() * words.length)];
    const num = Math.floor(100 + Math.random() * 900);
    const plainPassword = args.customPassword || `${w1}-${w2}-${num}`;

    const passwordHash = await hashPassword(plainPassword);

    if (args.targetUserId) {
      // Rotate password for existing user
      const existing = await ctx.db.get(args.targetUserId);
      if (!existing) throw new Error("Staff user not found");

      await ctx.db.patch(args.targetUserId, {
        passwordHash,
        ...(args.name && { name: args.name }),
        ...(args.role && { role: args.role }),
        updatedAt: now,
      });

      // Invalidate existing sessions
      const sessions = await ctx.db
        .query("adminSessions")
        .withIndex("by_user", (q) => q.eq("userId", args.targetUserId!))
        .collect();
      for (const s of sessions) await ctx.db.delete(s._id);

      return {
        success: true,
        isNew: false,
        email: existing.email,
        name: existing.name,
        role: existing.role,
        plainPassword,
      };
    } else {
      // Create new staff account with issued credentials
      if (!args.email || !args.name || !args.role) {
        throw new Error("Email, name, and role are required to issue new staff credentials");
      }

      const email = args.email.toLowerCase();
      const existing = await ctx.db
        .query("adminUsers")
        .withIndex("by_email", (q) => q.eq("email", email))
        .first();

      if (existing) throw new Error("Email already registered — select the existing user to rotate password");

      const userId = await ctx.db.insert("adminUsers", {
        email,
        passwordHash,
        name: args.name,
        role: args.role,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      });

      return {
        success: true,
        isNew: true,
        userId,
        email,
        name: args.name,
        role: args.role,
        plainPassword,
      };
    }
  },
});

// List all staff users with extended operational status (for centralized /admin/staff).
export const listStaffWithStatus = query({
  args: { token: v.optional(v.string()) },
  handler: async (ctx, args) => {
    if (args.token) {
      await requireRole(ctx, args.token, MANAGER_PLUS);
    }
    const users = await ctx.db.query("adminUsers").collect();
    return users.map((u) => ({
      _id: u._id,
      email: u.email,
      name: u.name,
      role: u.role,
      isActive: u.isActive,
      lastLoginAt: u.lastLoginAt ?? null,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
    }));
  },
});

