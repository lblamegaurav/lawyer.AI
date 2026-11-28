#!/usr/bin/env node
import crypto from "node:crypto";

const password = process.argv[2];
if (!password || password.length < 12) {
  console.error("Usage: node scripts/hash-admin-password.mjs <password-min-12-chars>");
  process.exit(1);
}

const salt = crypto.randomBytes(16).toString("hex");
const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
console.log(`ADMIN_MASTER_PASSWORD_HASH=scrypt:${salt}:${derived}`);
