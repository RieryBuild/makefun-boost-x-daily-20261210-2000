// Boost make.fun's newest posts on X — entry program (Node 22, standard library only).
//
// It reads POSTS.json from the repository root, validates the list the way the
// house reads it (1-4 posts, x.com/twitter.com status addresses, one X account,
// no repeated post), then copies it byte-for-byte to /output/POSTS.json and
// exits 0. Nothing this program writes is scored: the house reads POSTS.json
// from the repository and the posts themselves from X. A list that fails the
// validation exits 1 with the first failing post named, so a bad list is
// caught here instead of being refused after submission.
//
// Outside the grader's container, MAKEFUN_BOT_DIR and MAKEFUN_OUTPUT_DIR
// stand in for /bot and /output:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const POSTS_FILE = join(BOT_DIR, 'POSTS.json');

// An X post address as the house reads it: x.com or twitter.com (www. or
// mobile. before either, or /i/web/status/<id>), the id digits only; a query
// or fragment after it is read past.
const POST_URL =
  /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:i\/web\/status\/|[^/\s]+\/status\/)(\d+)(?:[?#].*)?$/;
const HANDLE_URL =
  /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/([^/\s]+)\/status\/(\d+)(?:[?#].*)?$/;

function fail(message) {
  console.error(`POSTS.json invalid: ${message}`);
  process.exit(1);
}

let raw;
try {
  raw = readFileSync(POSTS_FILE, 'utf8');
} catch (err) {
  fail(`could not be read from ${BOT_DIR}: ${err.message}`);
}

let doc;
try {
  doc = JSON.parse(raw);
} catch (err) {
  fail(`not valid JSON: ${err.message}`);
}

if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
  fail('must be an object of the form {"posts": [...]}');
}
const posts = doc.posts;
if (!Array.isArray(posts)) fail('"posts" must be a list of post addresses');
if (posts.length < 1) fail('names no posts (1 to 4 required)');
if (posts.length > 4) fail(`names ${posts.length} posts (at most 4)`);

const seenIds = new Map();
let account = null;
for (let i = 0; i < posts.length; i++) {
  const url = posts[i];
  const label = `post ${i + 1}`;
  if (typeof url !== 'string') fail(`${label} is not a string`);
  const m = url.match(POST_URL);
  if (!m) fail(`${label} is not an X post address: ${url}`);
  const handle = url.match(HANDLE_URL)?.[1] ?? null;
  if (handle === null) fail(`${label} carries no account: ${url}`);
  if (handle.toLowerCase() === 'makefunai') {
    fail(`${label} is make.fun's own post, not the entrant's: ${url}`);
  }
  if (account === null) account = handle.toLowerCase();
  if (handle.toLowerCase() !== account) {
    fail(`${label} is by @${handle}, but post 1 is by @${account} (one account only)`);
  }
  if (seenIds.has(m[1])) {
    fail(`${label} repeats post id ${m[1]} (first used by post ${seenIds.get(m[1])})`);
  }
  seenIds.set(m[1], i + 1);
}

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  copyFileSync(POSTS_FILE, join(OUTPUT_DIR, 'POSTS.json'));
} catch (err) {
  fail(`could not be copied to ${OUTPUT_DIR}: ${err.message}`);
}
