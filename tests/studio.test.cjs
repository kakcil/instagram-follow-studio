const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {JSDOM} = require('jsdom');

const source = fs.readFileSync(path.join(__dirname, '../instagram-follow-studio.user.js'), 'utf8');
const cacheKey = 'follow-studio-cache';
const jobKey = 'local-unfollow-job';

function setup(store, url = 'https://www.instagram.com/') {
  const dom = new JSDOM('<html><body></body></html>', {url, runScripts: 'outside-only'});
  const w = dom.window;
  w.TextDecoder = TextDecoder;
  w.crypto.randomUUID = randomUUID;
  w.GM_getValue = (key, fallback) => structuredClone(store.has(key) ? store.get(key) : fallback);
  w.GM_setValue = (key, value) => store.set(key, structuredClone(value));
  w.GM_deleteValue = key => store.delete(key);
  w.GM_openInTab = () => { throw new Error('Real browser actions disabled in tests'); };
  w.eval(source);
  const panel = w.document.querySelector('#ig-follow-manager')?.shadowRoot;
  if (panel) {
    panel.querySelector('[data-mode]').value = 'background';
    panel.querySelector('input[type=number]').value = '0';
  }
  return {dom, w, panel};
}

// All names below are synthetic fixtures, never imported account records.
function archive(names, followers = []) {
  return {
    items: names.map((name, i) => ({name, timestamp: i + 1})),
    followingNames: names, followerNames: followers,
    followers: followers.length, following: names.length, filename: 'synthetic.zip'
  };
}

function fakeWorker(w, store, seen, outcomeFor) {
  w.GM_openInTab = (url, options) => {
    assert.equal(options.active, false);
    assert.equal(new URL(url).hostname, 'www.instagram.com');
    const job = store.get(jobKey);
    seen.push(job.username);
    const outcome = outcomeFor(job.username);
    store.set(jobKey, {...job, ...outcome, message: 'Synthetic test result'});
    return {close() {}};
  };
}

const {zipJson} = require('./zip-fixture.cjs');

test('panel stays closed, default delay is five seconds, followers and protected accounts never run', async t => {
  const store = new Map([[cacheKey, archive(['fixture_mutual', 'fixture_protected', 'fixture_candidate'], ['fixture_mutual'])],
    ['follow-studio-protected', {fixture_protected: {name: 'fixture_protected'}}]]);
  const {dom, w, panel} = setup(store);
  t.after(() => dom.window.close());
  assert.equal(panel.querySelector('[data-veil]').hidden, true);
  assert.equal(panel.querySelector('[data-manual]').open, false);
  assert.match(source, /min="0" value="5"/);
  panel.querySelector('textarea').value = 'fixture_mutual fixture_protected fixture_candidate';
  const seen = [];
  fakeWorker(w, store, seen, () => ({state: 'done', outcome: 'unfollowed'}));
  await panel.querySelector('[data-start]').onclick();
  assert.deepEqual(seen, ['fixture_candidate']);
  assert.equal(store.get('follow-studio-run-summary').unfollowed, 1);
  assert.equal(store.get(cacheKey).items.length, 0);
});

test('new ZIP replaces stale data, merges follower parts, preserves protection and retry records', async t => {
  const store = new Map([[cacheKey, archive(['fixture_stale'])],
    ['follow-studio-protected', {fixture_protected: {name: 'fixture_protected'}}],
    ['follow-studio-frozen', {fixture_missing: {name: 'fixture_missing'}}]]);
  const {dom, w, panel} = setup(store);
  t.after(() => dom.window.close());
  const row = (name, timestamp) => ({title: name, string_list_data: [{value: name, timestamp}]});
  const bytes = zipJson({
    'connections/followers_and_following/followers_1.json': [row('fixture_mutual', 3)],
    'connections/followers_and_following/followers_2.json': [row('fixture_mutual_two', 4)],
    'connections/followers_and_following/following.json': {relationships_following: [
      row('fixture_mutual', 3), row('fixture_mutual_two', 4), row('fixture_new', 5)]}
  });
  const file = new w.File([bytes], 'synthetic.zip');
  await panel.querySelector('[data-zip]').onchange({target: {files: [file]}});
  assert.deepEqual(store.get(cacheKey).items.map(item => item.name), ['fixture_new']);
  assert.equal(store.get(cacheKey).followers, 2);
  assert.equal(store.get(cacheKey).following, 3);
  assert.ok(store.get('follow-studio-protected').fixture_protected);
  assert.ok(store.get('follow-studio-frozen').fixture_missing);
  assert.equal(store.get(cacheKey).followingNames.includes('fixture_stale'), false);
});

test('a date-limited follower export blocks the unfollow queue instead of listing old mutual follows', async t => {
  const store = new Map();
  const {dom, w, panel} = setup(store);
  t.after(() => dom.window.close());
  const day = 86400, end = 1_800_000_000, start = end - 355 * day;
  const row = (name, timestamp) => ({title: '', string_list_data: [{value: name, timestamp}]});
  const followingRow = (name, timestamp) => ({title: name, string_list_data: [{href: `https://www.instagram.com/_u/${name}`, timestamp}]});
  const old = Array.from({length: 12}, (_, i) => followingRow(`fixture_old_${i}`, start - (400 + i) * day));
  const bytes = zipJson({
    'connections/followers_and_following/followers_1.json': [row('fixture_recent', start), row('fixture_latest', end)],
    'connections/followers_and_following/following.json': {relationships_following: [...old, followingRow('fixture_recent', end)]}
  });
  await panel.querySelector('[data-zip]').onchange({target: {files: [new w.File([bytes], 'synthetic.zip')]}});
  const saved = store.get(cacheKey);
  assert.match(saved.archiveWarning, /Tüm zamanlar/);
  assert.match(panel.querySelector('[data-caption]').textContent, /tarih aralığıyla indirilmiş/);
  assert.equal(panel.querySelector('[data-start]').disabled, true);

  // A list saved by an earlier version is flagged again when the panel reloads.
  store.set(cacheKey, {...saved, archiveWarning: ''});
  const reloaded = setup(store);
  t.after(() => reloaded.dom.window.close());
  assert.match(store.get(cacheKey).archiveWarning, /Tüm zamanlar/);

  // Complete all-time exports with mutual old follows stay usable.
  const complete = zipJson({
    'connections/followers_and_following/followers_1.json': [row('fixture_recent', start - 2000 * day)],
    'connections/followers_and_following/following.json': {relationships_following: [...old, followingRow('fixture_recent', end)]}
  });
  await panel.querySelector('[data-zip]').onchange({target: {files: [new w.File([complete], 'synthetic.zip')]}});
  assert.equal(store.get(cacheKey).archiveWarning, '');
});

test('not-found moves to retry section, generic errors stay main, retry only processes selected section', async t => {
  const store = new Map([[cacheKey, archive(['fixture_missing', 'fixture_error', 'fixture_success'])]]);
  const {dom, w, panel} = setup(store);
  t.after(() => dom.window.close());
  const seen = [];
  fakeWorker(w, store, seen, name => name === 'fixture_missing'
    ? {state: 'skipped', outcome: 'not_found'} : name === 'fixture_error'
      ? {state: 'error', outcome: 'error'} : {state: 'done', outcome: 'unfollowed'});
  await panel.querySelector('[data-start]').onclick();
  assert.deepEqual(store.get(cacheKey).items.map(item => item.name), ['fixture_error']);
  assert.deepEqual(Object.keys(store.get('follow-studio-frozen')), ['fixture_missing']);
  panel.querySelector('[data-tab=frozen]').click();
  seen.length = 0;
  fakeWorker(w, store, seen, () => ({state: 'done', outcome: 'unfollowed'}));
  await panel.querySelector('[data-start]').onclick();
  assert.deepEqual(seen, ['fixture_missing']);
  assert.deepEqual(Object.keys(store.get('follow-studio-frozen')), []);
  assert.deepEqual(store.get(cacheKey).items.map(item => item.name), ['fixture_error']);
});

test('worker rejects a mutual follower before clicking anything', async t => {
  const store = new Map([[cacheKey, archive(['fixture_mutual'], ['fixture_mutual'])],
    [jobKey, {id: 'fixture-job', username: 'fixture_mutual', state: 'running'}]]);
  const {dom} = setup(store, 'https://www.instagram.com/fixture_mutual/?local_unfollow_job=fixture-job');
  t.after(() => dom.window.close());
  assert.equal(store.get(jobKey).state, 'skipped');
  assert.equal(store.get(jobKey).outcome, 'follower');
});
