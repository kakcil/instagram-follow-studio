// ==UserScript==
// @name         Follow Studio
// @namespace    local.instagram.unfollow
// @version      4.1.2
// @description  Instagram JSON ZIP arşivini karşılaştırır; korunan hesapları hariç tutarak takip listeni düzenler.
// @license      MIT
// @homepageURL  https://github.com/kakcil/instagram-follow-studio
// @supportURL   https://github.com/kakcil/instagram-follow-studio/issues
// @downloadURL  https://raw.githubusercontent.com/kakcil/instagram-follow-studio/main/instagram-follow-studio.user.js
// @updateURL    https://raw.githubusercontent.com/kakcil/instagram-follow-studio/main/instagram-follow-studio.user.js
// @run-at       document-end
// @match        https://www.instagram.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_openInTab
// ==/UserScript==

(async () => {
  'use strict';
  const localize = value => value;
  const locale = () => 'tr-TR';
  const profileDetails = item => ({photo: item.photoUrl, followedAt: item.timestamp * 1000 || 0});
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const key = 'local-unfollow-job';
  const labels = {
    following: ['Following', 'Takiptesin', 'Takip ediliyor'],
    unfollow: ['Unfollow', 'Takibi bırak', 'Takipten çık'],
    follow: ['Follow', 'Follow Back', 'Takip Et', 'Takip et', 'Sen de takip et']
  };
  const normalize = s => s.replace(/\s+/g, ' ').trim().toLocaleLowerCase();
  const button = names => [...document.querySelectorAll('button,[role="button"]')]
    .find(el => el.getClientRects().length && !el.disabled &&
      names.some(n => normalize(el.innerText || '') === normalize(n)));
  async function waitFor(fn, timeout = 20000) {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      const result = fn();
      if (result) return result;
      await sleep(100);
    }
    throw new Error('Beklenen düğme bulunamadı; işlem durduruldu.');
  }
  const token = new URL(location.href).searchParams.get('local_unfollow_job');
  if (token) {
    const job = GM_getValue(key, null);
    const username = location.pathname.split('/').filter(Boolean)[0];
    if (!job || job.id !== token || job.username !== username || job.state !== 'running') return;
    const active = () => {
      const current = GM_getValue(key, null);
      if (!current || current.id !== token || current.state !== 'running') throw new Error('Durduruldu.');
      if (Object.prototype.hasOwnProperty.call(GM_getValue('follow-studio-protected', {}), username)) {
        GM_setValue(key, {...current, state: 'skipped', outcome: 'protected', message: username + ': korunan hesap, atlandı'});
        throw new Error('Korunan hesap');
      }
      const archive = GM_getValue('follow-studio-cache', null);
      if (!archive || archive.archiveWarning || !Array.isArray(archive.followerNames) || !Array.isArray(archive.followingNames) || archive.followerNames.includes(username) || !archive.followingNames.includes(username)) {
        GM_setValue(key, {...current, state: 'skipped', outcome: 'follower', message: username + ': takipçi verisi uygun değil; işlem yapılmadı'});
        throw new Error('Takipçi doğrulaması başarısız');
      }
    };
    const progress = text => { active(); GM_setValue(key, {...job, progress: text}); };
    let stage = 'profile';
    try {
      progress('Profil düğmesi bekleniyor');
      const first = await waitFor(() => button(labels.following) || button(labels.follow), 2000);
      active();
      if (button(labels.following)) {
        stage = 'unfollow';
        progress('Following menüsü açılıyor');
        first.click();
        const second = await waitFor(() => button(labels.unfollow));
        active();
        progress('Takip bırakılıyor, sonuç bekleniyor');
        second.click();
        await waitFor(() => button(labels.follow));
        active();
        GM_setValue(key, {...job, state: 'done', outcome: 'unfollowed', message: `${username}: takip bırakıldı`});
      } else {
        GM_setValue(key, {...job, state: 'done', outcome: 'already', message: `${username}: zaten takip edilmiyor`});
      }
    } catch (error) {
      const current = GM_getValue(key, null);
      if (current && current.id === token && current.state === 'running')
        GM_setValue(key, {...job, state: stage === 'profile' ? 'skipped' : 'error', outcome: stage === 'profile' ? 'not_found' : 'error', message: `${username}: ${stage === 'profile' ? 'profil düğmesi 2 saniyede bulunamadı; atlandı' : error.message}`});
    }
    return;
  }

  if (window.top !== window.self) return;

  const host = document.createElement('div');
  host.id = 'ig-follow-manager';
  document.body.append(host);
  const panel = host.attachShadow({mode: 'open'});
  panel.innerHTML = `
  <style>
    :host{all:initial;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#edf0f7;font-size:14px;line-height:1.5}
    *{box-sizing:border-box}button,input,textarea,select{font:inherit}button,summary,select{cursor:pointer}button{color:inherit}button:disabled{opacity:.4;cursor:default}button:focus-visible,a:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid #ac9bff;outline-offset:3px}
    [hidden]{display:none!important}.veil{position:fixed;inset:0;z-index:2147483646;background:#070910a6;backdrop-filter:blur(12px);display:grid;place-items:center;padding:20px;animation:veil-in .22s ease}
    .dialog{width:min(680px,100%);max-height:90vh;display:flex;flex-direction:column;background:linear-gradient(145deg,#242133 0%,#151923 38%,#151923 100%);border:1px solid #ffffff1c;border-radius:24px;box-shadow:0 32px 110px #0009;overflow:hidden;animation:slide-in .28s ease}
    header{display:flex;align-items:center;gap:14px;padding:24px 26px 18px}.brand-icon{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:linear-gradient(135deg,#a294ff,#7461db);font-size:23px;box-shadow:0 6px 24px #9e8eff33}h1{font-size:21px;letter-spacing:-.6px;font-weight:650;margin:0}.subtitle{margin:3px 0 0;font-size:12px;color:#a7adbf}.close{margin-left:auto;background:#ffffff08;border:1px solid #ffffff13;width:34px;height:34px;border-radius:50%;font-size:22px}
    .body{overflow:auto;padding:0 26px 22px;scrollbar-width:thin;scrollbar-color:#4d4961 transparent}.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:8px 0 18px}.stat{background:#ffffff04;border:1px solid #ffffff0b;border-radius:14px;padding:12px 14px}.stat small{display:block;color:#989eb1;font-size:11px}.stat strong{display:block;font-size:23px;font-weight:600;margin-top:2px;font-variant-numeric:tabular-nums}.stat:last-child strong{color:#b7aaff}
    .upload{position:relative;display:flex;align-items:center;gap:13px;padding:17px;border:1px dashed #9c8cfd66;border-radius:15px;background:#9c8cfd09;transition:background .2s,border-color .2s;cursor:pointer}.upload:hover{background:#9c8cfd17;border-color:#b3a3ff}.upload-icon{font-size:24px;color:#b5a6ff}.upload strong{display:block;font-size:13px}.upload small{display:block;color:#9fa5b7;font-size:11px;margin-top:2px}.upload input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.upload:focus-within{outline:2px solid #ac9bff}.file-caption{font-size:11px;color:#9199af;overflow-wrap:anywhere;margin:8px 0 17px}.file-caption.error{color:#ffadae}
    .toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin:18px 0 12px}.tabs{display:flex;max-width:100%;overflow-x:auto;gap:3px;padding:4px;border:1px solid #ffffff0b;border-radius:12px;background:#0c101a77}.tabs button{border:0;background:transparent;padding:7px 10px;border-radius:8px;color:#8e98ad;font-size:12px;white-space:nowrap}.tabs button[aria-selected=true]{background:#343043;color:#e8e0ff;box-shadow:0 2px 5px #0002}.badge{font-size:10px;opacity:.7;margin-left:3px}select{background:#1c2030;border:1px solid #ffffff15;border-radius:9px;color:#b9c0d3;padding:8px;font-size:11px;max-width:165px}
    .list{display:flex;flex-direction:column;gap:6px;max-height:295px;overflow:auto;scrollbar-width:thin;scrollbar-color:#4d4961 transparent}.account{display:flex;align-items:center;gap:12px;padding:11px 12px;border:1px solid #ffffff08;background:#ffffff03;border-radius:12px;transition:background .16s,transform .16s}.account:hover{background:#ffffff08;transform:translateX(2px)}.avatar{display:grid;place-items:center;flex-shrink:0;width:35px;height:35px;border-radius:11px;background:linear-gradient(135deg,#b1a0ff20,#6da4c31a);color:#bfb2ff;font-size:13px;font-weight:600}.account-info{min-width:0;flex:1}.account a{display:block;overflow:hidden;text-overflow:ellipsis;color:#e2e6f1;text-decoration:none;font-size:13px;font-weight:550}.account a:hover{color:#c2b4ff}.date{display:block;color:#848da3;font-size:10px;margin-top:1px}.row-action{border:1px solid #ffffff10;border-radius:8px;background:#ffffff05;color:#aab2c5;font-size:11px;padding:5px 9px;transition:background .15s,color .15s}.row-action:hover{background:#a294ff20;color:#c9baff}.remove{border:0;background:transparent;color:#778196;font-size:20px;padding:0 4px}.remove:hover{color:#ffa6ac}.protected{border-color:#69d3b722}.protected .avatar{color:#92dfc8;background:#69d3b716}.pill{font-size:10px;color:#92dfc8;padding:4px 8px;border-radius:8px;background:#69d3b70d;border:1px solid #69d3b725;white-space:nowrap}
    .empty{text-align:center;padding:35px 20px;color:#8d96ab;font-size:12px;border:1px dashed #ffffff10;border-radius:14px}.note{font-size:11px;color:#858fa5;margin:10px 0 0}details{margin-top:16px;border-top:1px solid #ffffff0b;padding-top:12px}summary{font-size:12px;color:#9ca6bc;user-select:none}textarea{width:100%;margin-top:10px;border:1px solid #ffffff15;background:#0f1320;color:#dbe0ed;border-radius:10px;padding:12px;resize:vertical;font-size:12px}.manual-hint{color:#78839a;font-size:11px;margin:8px 0}.protect-form{display:flex;gap:8px;margin:0 0 10px}.protect-form input{flex:1;min-width:0;background:#0f1320;color:#dbe0ed;border:1px solid #ffffff15;border-radius:9px;padding:8px 10px;font-size:12px}.secondary{border:1px solid #ffffff15;background:#ffffff05;color:#aeb7cc;border-radius:9px;padding:7px 11px;font-size:11px}
    .settings{display:flex;align-items:center;justify-content:space-between;margin-top:18px;gap:12px}.settings label{font-size:12px;color:#acb5c8}.seconds{display:flex;align-items:center;gap:8px;color:#727e97;font-size:11px}.seconds input{background:#0e1220;color:#d8dff0;border:1px solid #ffffff15;border-radius:9px;width:66px;padding:8px;text-align:center}.estimate{padding:13px 14px;margin:12px 0 0;border:1px solid #a799ff15;border-radius:12px;background:#a799ff06;color:#a6aec4;font-size:11px;font-variant-numeric:tabular-nums}.activity{margin-top:12px;border:0;padding-top:0}.activity pre{white-space:pre-wrap;overflow-wrap:anywhere;max-height:115px;overflow:auto;color:#8d9ab3;font:11px/1.7 ui-monospace,SFMono-Regular,monospace;margin:8px 0 0}
    footer{padding:16px 26px;border-top:1px solid #ffffff0d;background:#0f131d55;display:flex;align-items:center;gap:10px}.status{font-size:11px;color:#929eb6;margin-right:auto;display:flex;align-items:center;gap:7px}.dot{width:6px;height:6px;background:#95d6ba;border-radius:50%;box-shadow:0 0 10px #95d6ba44}.primary{border:1px solid #b7a5ff33;border-radius:11px;background:linear-gradient(135deg,#a193ee,#8674d8);color:#141222;padding:10px 18px;font-weight:650;font-size:12px;box-shadow:0 5px 20px #9986f52b;transition:filter .15s,transform .15s}.primary:hover{filter:brightness(1.1);transform:translateY(-1px)}.stop{border:1px solid #ffb6ba22;background:#ffb6ba06;color:#dc9ea8;border-radius:11px;padding:10px 13px;font-size:12px}
    .launcher{position:fixed;right:22px;bottom:24px;z-index:2147483645;box-shadow:0 8px 35px #0005;border:1px solid #c9baff44;background:#262337;color:#e7dfff;border-radius:15px;padding:12px 17px;font-size:13px;cursor:pointer}
    @keyframes veil-in{from{opacity:0}to{opacity:1}}@keyframes slide-in{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}
    @media(max-width:560px){.veil{padding:10px}.dialog{border-radius:18px;max-height:94vh}header{padding:18px}.body{padding:0 16px 18px}footer{padding:14px 16px}.toolbar{align-items:stretch;flex-direction:column}select{max-width:none}.stat{padding:10px}.stat strong{font-size:19px}}
    @media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
  </style>
  <button class="launcher" data-open>✦ Follow Studio</button>
  <div class="veil" data-veil hidden>
    <section class="dialog" role="dialog" aria-modal="true" aria-labelledby="studio-title" tabindex="-1">
      <header><div class="brand-icon" aria-hidden="true">✦</div><div><h1 id="studio-title">Follow Studio</h1><p class="subtitle">Takip listeni düzenle. Sevdiklerini koru.</p></div><button class="close" data-close aria-label="Modalı kapat">×</button></header>
      <div class="body">
        <div class="stats"><div class="stat"><small data-stat-label="first">TAKİPÇİ</small><strong data-followers>—</strong></div><div class="stat"><small data-stat-label="second">TAKİP EDİLEN</small><strong data-following>—</strong></div><div class="stat"><small data-stat-label="third">İŞLEM LİSTESİ</small><strong data-count>0</strong></div></div>
        <p class="note" data-run-note hidden></p>
        <label class="upload"><span class="upload-icon" aria-hidden="true">↥</span><span><strong>Instagram ZIP dosyanı seç</strong><small>JSON arşivi · Bilgisayarında işlenir</small></span><input data-zip type="file" accept=".zip" aria-label="Instagram ZIP dosyası seç"></label>
        <p class="file-caption" data-caption>ZIP yükle veya son kaydedilen listeyle devam et.</p><button class="secondary" data-reset>Liste hafızasını sıfırla</button>
        <div class="toolbar"><div class="tabs" role="tablist" aria-label="Hesap listeleri"><button data-tab="queue" role="tab" aria-selected="true">Takip bırak <span class="badge" data-q-badge>0</span></button><button data-tab="all" role="tab" aria-selected="false">Herkes <span class="badge" data-a-badge>0</span></button><button data-tab="protected" role="tab" aria-selected="false">Korunanlar <span class="badge" data-p-badge>0</span></button><button data-tab="frozen" role="tab" aria-selected="false">Dondurulmuş hesaplar <span class="badge" data-f-badge>0</span></button></div><select data-sort aria-label="Takip etme tarihine göre sırala"><option value="asc">ASC · Eski → yeni</option><option value="desc">DESC · Yeni → eski</option></select></div>
        <div data-protect hidden><form class="protect-form" data-protect-form><input data-protect-input type="text" aria-label="Korunacak hesaplar" placeholder="@kullanıcı veya profil linki · Birden fazla için boşluk ya da virgül" autocapitalize="none" spellcheck="false"><button class="secondary" type="submit">Korumaya ekle</button></form><p class="manual-hint" data-protect-status role="status"></p></div><div class="list" data-results role="tabpanel"></div><p class="note" data-note>Koru: hesabı kalıcı olarak korur. ×: yalnızca bu listeden çıkarır.</p>
        <details data-manual><summary>Elle kullanıcı listesi gir</summary><textarea rows="4" aria-label="İşlem listesi" placeholder="@kullanıcı veya profil linki · Her satırda bir hesap"></textarea><p class="manual-hint">Korunan hesaplar elle girilse de işleme alınmaz.</p><button class="secondary" data-list>Listeyi yapıştır</button></details>
        <div class="settings"><label for="worker-mode">İşlem yöntemi</label><select id="worker-mode" data-mode><option value="iframe">Iframe · Sekme açmadan</option><option value="background">Arka plan sekmesi</option></select></div>
        <div class="settings"><label for="wait-seconds">İşlemler arası bekleme</label><div class="seconds"><input id="wait-seconds" type="number" min="0" value="5" aria-label="Bekleme saniyesi"><span>saniye</span></div></div>
        <p class="estimate" data-estimate aria-live="polite"></p>
        <details class="activity"><summary>İşlem günlüğü</summary><pre aria-live="polite"></pre></details>
      </div>
      <footer><span class="status"><span class="dot"></span><span data-status>Hazır</span></span><button class="stop" data-stop>Durdur</button><button class="primary" data-start>Başlat ↗</button></footer>
    </section>
  </div>`;

  const start = panel.querySelector('[data-start]');
  const log = panel.querySelector('pre');

  let completed = 0;
  let total = 0;
  let elapsedOperations = 0;
  function updateEstimate() {
    const manualCount = new Set(panel.querySelector('textarea').value.split(/[\s,;]+/).filter(Boolean).map(value => { try { return parseName(value); } catch (error) { return value; } }).filter(name => !protectedNow(name) && eligibleNow(name))).size;
    const count = activeTab === 'frozen' ? frozenItems(true).length : activeTab === 'all' ? allItems().length : activeTab === 'protected' ? 0 : manualCount;
    const delay = Math.max(0, Number(panel.querySelector('input[type=number]').value) || 0);
    const remaining = total ? Math.max(0, total - completed) : count;
    const average = completed ? elapsedOperations / completed / 1000 : 0;
    const seconds = Math.max(0, remaining - 1) * delay + remaining * average;
    const finish = new Date(Date.now() + seconds * 1000);
    const duration = localize(seconds >= 3600 ? `${Math.floor(seconds / 3600)} sa ${Math.ceil((seconds % 3600) / 60)} dk` : `${Math.ceil(seconds / 60)} dk`);
    const detail = localize(completed ? `(kalan ${remaining} hesap; ölçülen işlem ortalaması ${average.toFixed(1)} sn)` :
      '(yalnızca bekleme; gerçek tahmin ilk işlemden sonra)');
    panel.querySelector('[data-estimate]').textContent = localize(count ?
      `${count} hesap · Tahmini süre: ${duration} · Bitiş: ${finish.toLocaleString(locale())} ${detail}` :
      'Liste girildiğinde tahmini bitiş burada görünür.');
  }
  panel.querySelector('textarea').addEventListener('input', updateEstimate);
  panel.querySelector('input[type=number]').addEventListener('input', updateEstimate);

  let runSummary = GM_getValue('follow-studio-run-summary', null);
  let running = false;
  let loading = false;
  let iframeUnavailable = false;
  let activeTab = 'queue';
  let listData = GM_getValue('follow-studio-cache', null);
  if (listData && (!Array.isArray(listData.followerNames) || !Array.isArray(listData.followingNames))) {
    listData.archiveWarning = 'Eski kayıtta takipçi doğrulama verisi yok. Takipçiler ve takip edilenler için tüm zamanları içeren JSON ZIP’i bir kez yeniden yükle.';
    GM_setValue('follow-studio-cache', listData);
  }
  // Instagram applies the export date range to followers, so a "Last year" ZIP drops older followers
  // while following still reaches back years. Those mutual follows would look like candidates.
  const followerCoverageWarning = data => {
    const day = 86400;
    const first = Number(data.firstFollower);
    if (!Number.isFinite(first) || first <= 0) return '';
    const times = (data.items || []).map(item => Number(item.timestamp) || 0);
    const archiveEnd = Math.max(Number(data.lastFollower) || 0, ...times);
    const older = times.filter(time => time && time < first - 30 * day).length;
    if (older < 10 || archiveEnd - first > 400 * day) return '';
    return `Takipçi listesi ${new Date(first * 1000).toLocaleDateString(locale())} tarihinden başlıyor ama ${older} aday daha önce takip edilmiş. ZIP tarih aralığıyla indirilmiş; eski takipçiler eksik olduğu için seni takip edenler de aday görünür. Instagram’dan tarih aralığını “Tüm zamanlar” seçerek yeniden indir.`;
  };
  if (listData && Array.isArray(listData.followerNames) && Array.isArray(listData.followingNames)) {
    listData.archiveWarning = followerCoverageWarning(listData);
    listData.archiveNotice = '';
    GM_setValue('follow-studio-cache', listData);
  }
  // "Herkes" lists every followed account, so keep the full following list next to the candidates.
  if (listData && Array.isArray(listData.followingNames) && !Array.isArray(listData.followingItems)) {
    const known = new Map((listData.items || []).map(item => [item.name, item]));
    listData.followingItems = listData.followingNames.map(name => known.get(name) || {name, timestamp: 0});
    GM_setValue('follow-studio-cache', listData);
  }
  const eligibleFromArchive = (data, name) => Boolean(data && !data.archiveWarning &&
    Array.isArray(data.followerNames) && Array.isArray(data.followingNames) &&
    data.followingNames.includes(name) && !data.followerNames.includes(name));
  const eligibleNow = name => eligibleFromArchive(listData, name);
  // Unfollowing everyone needs only the following list; follower coverage does not matter.
  const followingNow = name => Boolean(listData && Array.isArray(listData.followingNames) && listData.followingNames.includes(name));
  const runEligible = (name, list) => list === 'all' ? followingNow(name)
    : list === 'frozen' ? eligibleNow(name) || Boolean(frozenAccounts[name]?.allMode && followingNow(name))
    : eligibleNow(name);
  let excluded = new Set(listData && listData.excluded || []);
  const protectedKey = 'follow-studio-protected';
  let protectedAccounts = GM_getValue(protectedKey, {});
  const frozenKey = 'follow-studio-frozen';
  let frozenAccounts = GM_getValue(frozenKey, {});
  // Remove only the automatic protection records created by v3.9.
  // Entries created through Hide do not carry this migration marker.
  for (const [name, record] of Object.entries(protectedAccounts)) {
    if (record && record.reason === 'Kullanıcı takipleştiğini doğruladı') delete protectedAccounts[name];
  }
  GM_setValue(protectedKey, protectedAccounts);
  const report = message => { log.textContent += localize(message) + '\n'; log.scrollTop = log.scrollHeight; };
  const protectedNow = name => Object.prototype.hasOwnProperty.call(GM_getValue(protectedKey, {}), name);
  const parseName = value => {
    let name = value.trim().replace(/^@/, '').toLowerCase();
    if (/^https?:\/\//i.test(value)) {
      const url = new URL(value);
      if (!['www.instagram.com', 'instagram.com'].includes(url.hostname)) throw new Error('Instagram profil linki kullan.');
      const parts = url.pathname.split('/').filter(Boolean);
      if (parts[0] === '_u') parts.shift();
      if (parts.length !== 1) throw new Error('Geçersiz profil linki: ' + value);
      name = parts[0].toLowerCase();
    }
    if (!/^[a-z0-9._]{1,30}$/.test(name) || ['accounts','explore','reels','direct','stories','p'].includes(name)) throw new Error('Geçersiz kullanıcı: ' + value);
    return name;
  };
  function sortedAccounts(items, order) {
    return [...items].sort((a,b) => {
      const first = profileDetails(a).followedAt;
      const second = profileDetails(b).followedAt;
      if (!first && second) return 1;
      if (first && !second) return -1;
      return (order === 'desc' ? -1 : 1) * (first - second) || a.name.localeCompare(b.name);
    });
  }
  const queueItems = () => sortedAccounts((listData && listData.items || []).filter(item =>
    eligibleNow(item.name) && !Object.prototype.hasOwnProperty.call(frozenAccounts, item.name) && !Object.prototype.hasOwnProperty.call(protectedAccounts, item.name) && !excluded.has(item.name)), panel.querySelector('[data-sort]').value);
  const allItems = () => sortedAccounts((listData && listData.followingItems || []).filter(item =>
    followingNow(item.name) && !Object.prototype.hasOwnProperty.call(frozenAccounts, item.name) && !Object.prototype.hasOwnProperty.call(protectedAccounts, item.name)), panel.querySelector('[data-sort]').value);
  function frozenItems(eligibleOnly = false) {
    return sortedAccounts(Object.values(frozenAccounts).filter(item => !protectedNow(item.name) && (!eligibleOnly || runEligible(item.name, 'frozen'))), panel.querySelector('[data-sort]').value);
  }
  function saveFrozen() { GM_setValue(frozenKey, frozenAccounts); }
  function removeFromMain(name) {
    if (listData) { listData.items = listData.items.filter(item => item.name !== name); if (listData.followingItems) listData.followingItems = listData.followingItems.filter(item => item.name !== name); saveCache(); }
    panel.querySelector('textarea').value = panel.querySelector('textarea').value.split(/[\s,;]+/).filter(value => { try { return parseName(value) !== name; } catch (error) { return true; } }).join('\n');
  }
  function moveToFrozen(name, message) {
    const item = (listData && listData.items || []).find(entry => entry.name === name) || (listData && listData.followingItems || []).find(entry => entry.name === name) || frozenAccounts[name] || {name, timestamp: 0};
    frozenAccounts[name] = {...item, lastAttemptAt: Date.now(), lastMessage: message, allMode: runSummary?.list === 'all' || Boolean(frozenAccounts[name]?.allMode)};
    saveFrozen(); removeFromMain(name);
    if (runSummary) { runSummary.frozen = (runSummary.frozen || 0) + 1; GM_setValue('follow-studio-run-summary', runSummary); }
  }
  function updateStartButton() {
    start.textContent = localize(activeTab === 'frozen' ? 'Başlat ↻' : activeTab === 'all' ? 'Herkesi takipten çık ↗' : 'Başlat ↗');
    start.disabled = running || loading || activeTab === 'protected' || (activeTab === 'queue' && Boolean(listData && listData.archiveWarning)) || (activeTab === 'frozen' && !frozenItems(true).length) || (activeTab === 'all' && !allItems().length);
  }
  function saveCache() { if (listData) { listData.excluded = [...excluded]; GM_setValue('follow-studio-cache', listData); } }
  function renderStats(queue) {
    const labels = panel.querySelectorAll('[data-stat-label]');
    const first = panel.querySelector('[data-followers]');
    const second = panel.querySelector('[data-following]');
    const third = panel.querySelector('[data-count]');
    const note = panel.querySelector('[data-run-note]');
    if (runSummary) {
      labels[0].textContent = localize('TAKİPTEN ÇIKARILAN');
      labels[1].textContent = localize('BAŞARISIZ / ATLANAN');
      labels[2].textContent = localize('KALAN');
      first.textContent = runSummary.unfollowed;
      second.textContent = runSummary.failed;
      third.textContent = Math.max(0, runSummary.total - runSummary.processed);
      first.style.color = '#92dfc8'; second.style.color = runSummary.failed ? '#f0a9af' : '';
      note.hidden = false;
      note.style.margin = '-6px 0 16px';
      const extras = [];
      if (runSummary.already) extras.push(`${runSummary.already} hesap zaten takip edilmiyordu`);
      if (runSummary.frozen) extras.push(`${runSummary.frozen} hesap dondurulmuş bölümünde`);
      if (runSummary.protected) extras.push(`${runSummary.protected} korunan hesap atlandı`);
      if (!running) extras.push('Son çalışmanın sonucu');
      note.textContent = [`${runSummary.processed} / ${runSummary.total} hesap işlendi`, ...extras].map(localize).join(' · ');
    } else {
      labels[0].textContent = localize('TAKİPÇİ'); labels[1].textContent = localize('TAKİP EDİLEN'); labels[2].textContent = localize('İŞLEM LİSTESİ');
      first.textContent = listData ? listData.followers : '—'; second.textContent = listData ? listData.following : '—'; third.textContent = activeTab === 'frozen' ? frozenItems().length : activeTab === 'all' ? allItems().length : queue.length;
      first.style.color = ''; second.style.color = ''; note.hidden = true;
    }
  }
  function recordOutcome(job) {
    if (!runSummary) return;
    runSummary.processed++;
    if (job.outcome === 'protected') runSummary.protected++;
    else if (job.state === 'done' && (job.outcome === 'already' || (job.message || '').includes('zaten takip edilmiyor'))) runSummary.already++;
    else if (job.state === 'done') runSummary.unfollowed++;
    else runSummary.failed++;
    GM_setValue('follow-studio-run-summary', runSummary);
    renderStats(queueItems());
  }
  function refreshLists(syncQueue = true) {
    protectedAccounts = GM_getValue(protectedKey, {});
    frozenAccounts = GM_getValue(frozenKey, {});
    const queue = queueItems();
    renderStats(queue);
    panel.querySelector('[data-q-badge]').textContent = queue.length;
    panel.querySelector('[data-p-badge]').textContent = Object.keys(protectedAccounts).length;
    panel.querySelector('[data-f-badge]').textContent = frozenItems().length;
    panel.querySelector('[data-a-badge]').textContent = allItems().length;
    panel.querySelector('[data-manual]').hidden = activeTab !== 'queue';
    panel.querySelector('[data-protect]').hidden = activeTab !== 'protected';
    for (const tab of panel.querySelectorAll('[data-tab]')) tab.setAttribute('aria-selected', String(tab.dataset.tab === activeTab));
    panel.querySelector('[data-note]').textContent = localize(activeTab === 'protected' ? 'Bu hesaplar kalıcı olarak korunur ve hiçbir işlem listesinde takipten çıkarılmaz.' : activeTab === 'frozen' ? 'Bulunamayan hesaplar. Başlat yalnızca bu bölümü yeniden dener; korunanlar ve ZIP’e göre uygun olmayanlar işleme alınmaz.' : activeTab === 'all' ? 'ZIP’e göre takip ettiğin herkes. Korunan hesaplar atlanır; Koru ile listeden çıkarabilirsin.' : 'Koru: hesabı kalıcı olarak korur. ×: yalnızca bu listeden çıkarır.');
    const area = panel.querySelector('[data-results]');
    area.replaceChildren();
    const items = activeTab === 'protected' ? sortedAccounts(Object.values(protectedAccounts), panel.querySelector('[data-sort]').value) : activeTab === 'frozen' ? frozenItems() : activeTab === 'all' ? allItems() : queue;
    if (!items.length) {
      const empty = document.createElement('div'); empty.className = 'empty';
      empty.textContent = localize(activeTab === 'protected' ? 'Koru ile koruduğun veya elle eklediğin hesaplar burada görünecek.' : activeTab === 'frozen' ? 'Bulunamayan hesaplar buraya taşınacak.' : activeTab === 'all' ? (listData ? 'Takipten çıkarılacak hesap kalmadı.' : 'ZIP dosyanı yükle; takip ettiğin herkes burada görünsün.') : listData ? (listData.archiveWarning || 'İşlem listesinde hesap kalmadı.') : 'ZIP dosyanı yükle; seni takip etmeyenler burada görünsün.');
      area.append(empty);
    }
    for (const item of items) {
      const row = document.createElement('div'); row.className = 'account' + (activeTab === 'protected' ? ' protected' : '');
      const avatar = document.createElement('span'); avatar.className = 'avatar'; avatar.textContent = item.name.slice(0,2).toUpperCase();
      const {photo, followedAt} = profileDetails(item);
      try {
        const url = new URL(photo);
        if (url.protocol === 'https:' && !url.username && !url.password &&
            /(^|\.)(cdninstagram\.com|fbcdn\.net)$/i.test(url.hostname)) {
          const image = document.createElement('img');
          image.alt = '';
          image.loading = 'lazy';
          image.referrerPolicy = 'no-referrer';
          avatar.style.position = 'relative';
          image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border-radius:inherit;object-fit:cover;opacity:0';
          image.addEventListener('load', () => { image.style.opacity = '1'; }, {once: true});
          avatar.append(image);
          image.src = url.href;
        }
      } catch {}
      const info = document.createElement('div'); info.className = 'account-info';
      const link = document.createElement('a'); link.href = `https://www.instagram.com/${item.name}/`; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = '@' + item.name;
      const date = document.createElement('span'); date.className = 'date'; date.textContent = localize(followedAt ? 'Kayıtlı takip tarihi · ' + new Date(followedAt).toLocaleDateString(locale()) : 'Takip tarihi bilinmiyor');
      info.append(link,date);
      if (activeTab === 'frozen') {
        const attempt = document.createElement('span'); attempt.className = 'date';
        attempt.textContent = localize(runEligible(item.name, 'frozen') ? ('Son deneme · ' + (item.lastAttemptAt ? new Date(item.lastAttemptAt).toLocaleString(locale()) : '—')) : 'Bu ZIP’e göre işleme alınamaz');
        info.append(attempt);
      }
      row.append(avatar,info);
      if (activeTab === 'protected') {
        const tag = document.createElement('span'); tag.className = 'pill'; tag.textContent = localize('✓ Korunuyor'); row.append(tag);
        const remove = document.createElement('button');
        remove.className = 'remove';
        remove.textContent = '×';
        remove.title = localize('Korumayı kaldır');
        remove.setAttribute('aria-label', localize(item.name + ' hesabının korumasını kaldır'));
        remove.disabled = running || loading;
        remove.onclick = () => {
          if (running || loading) return;
          protectedAccounts = GM_getValue(protectedKey, {});
          delete protectedAccounts[item.name];
          GM_setValue(protectedKey, protectedAccounts);
          if (eligibleNow(item.name) && !excluded.has(item.name) && !listData.items?.some(entry => entry.name === item.name)) {
            listData.items = [...(listData.items || []), {name: item.name, timestamp: item.timestamp, photoUrl: item.photoUrl}];
            saveCache();
          }
          refreshLists();
          report('@' + item.name + ' için koruma kaldırıldı.');
        };
        row.append(remove);
      } else {
        const hide = document.createElement('button'); hide.className = 'row-action'; hide.textContent = localize('Koru'); hide.title = localize('Kalıcı olarak korunanlara taşı'); hide.disabled = running || loading;
        hide.onclick = () => {
          if (running || loading) return;
          protectedAccounts = GM_getValue(protectedKey, {});
          protectedAccounts[item.name] = {...item, hiddenAt: Date.now()};
          GM_setValue(protectedKey, protectedAccounts);
          delete frozenAccounts[item.name]; saveFrozen();
          completed = 0; total = 0; elapsedOperations = 0;
          refreshLists(); report('@' + item.name + ' kalıcı olarak korundu.');
        };
        const remove = document.createElement('button'); remove.className = 'remove'; remove.textContent = '×'; remove.title = localize('Bu işlem listesinden çıkar'); remove.setAttribute('aria-label', localize(item.name + ' hesabını bu listeden çıkar')); remove.disabled = running || loading;
        remove.onclick = () => { if (running || loading) return; if (activeTab === 'frozen') { delete frozenAccounts[item.name]; saveFrozen(); } else { excluded.add(item.name); saveCache(); } completed = 0; total = 0; elapsedOperations = 0; refreshLists(); };
        row.append(...(activeTab === 'all' ? [hide] : [hide, remove]));
      }
      area.append(row);
    }
    if (syncQueue && listData && !running) panel.querySelector('textarea').value = queue.map(item => item.name).join('\n');
    updateEstimate();
    updateStartButton();
  }
  function lockControls() {
    panel.querySelector('[data-zip]').disabled = running || loading;
    panel.querySelector('[data-reset]').disabled = running || loading;
    panel.querySelector('[data-sort]').disabled = running || loading;
    panel.querySelector('[data-mode]').disabled = running || loading;
    panel.querySelector('textarea').disabled = running || loading;
    panel.querySelector('[data-list]').disabled = running || loading;
    start.disabled = running || loading || (activeTab === 'queue' && Boolean(listData && listData.archiveWarning));
    panel.querySelector('[data-protect-input]').disabled = loading;
    panel.querySelector('[data-protect-form] button').disabled = loading;
    panel.querySelector('[data-status]').textContent = localize(loading ? 'ZIP okunuyor' : running ? 'Çalışıyor' : 'Hazır');
    refreshLists(false);
  }
  panel.querySelector('[data-mode]').value = GM_getValue('follow-studio-mode', 'iframe');
  panel.querySelector('[data-mode]').onchange = () => GM_setValue('follow-studio-mode', panel.querySelector('[data-mode]').value);
  panel.querySelector('[data-sort]').value = GM_getValue('follow-studio-order', 'asc');
  panel.querySelector('[data-sort]').onchange = () => {
    if (running || loading) return;
    GM_setValue('follow-studio-order', panel.querySelector('[data-sort]').value);
    completed = 0; total = 0; elapsedOperations = 0; refreshLists();
  };
  for (const tab of panel.querySelectorAll('[data-tab]')) tab.onclick = () => { activeTab = tab.dataset.tab; refreshLists(false); };
  // Protection can be added during a run: every account is re-checked right before it is processed.
  panel.querySelector('[data-protect-form]').onsubmit = event => {
    event.preventDefault();
    if (loading) return;
    const input = panel.querySelector('[data-protect-input]');
    const status = panel.querySelector('[data-protect-status]');
    let names;
    try { names = [...new Set(input.value.split(/[\s,;]+/).filter(Boolean).map(parseName))]; }
    catch (error) { status.textContent = localize(error.message); return; }
    if (!names.length) { status.textContent = localize('Korunacak kullanıcı adını veya profil linkini yaz.'); return; }
    protectedAccounts = GM_getValue(protectedKey, {});
    frozenAccounts = GM_getValue(frozenKey, {});
    const known = new Map([...(listData && listData.followingItems || []), ...(listData && listData.items || [])].map(item => [item.name, item]));
    const added = names.filter(name => !Object.prototype.hasOwnProperty.call(protectedAccounts, name));
    for (const name of added) {
      protectedAccounts[name] = {...(known.get(name) || frozenAccounts[name] || {timestamp: 0}), name, hiddenAt: Date.now(), manual: true};
      delete frozenAccounts[name];
    }
    GM_setValue(protectedKey, protectedAccounts); saveFrozen();
    input.value = '';
    if (!running) { completed = 0; total = 0; elapsedOperations = 0; }
    refreshLists(false);
    const message = added.length ? `${added.length} hesap korunanlara eklendi: @${added.join(', @')}` : 'Bu hesaplar zaten korunuyor.';
    status.textContent = localize(message);
    report(message);
  };
  panel.querySelector('[data-list]').onclick = () => {
    const list = window.prompt(localize('Kullanıcı adlarını veya profil linklerini yapıştır:'), panel.querySelector('textarea').value);
    if (list !== null) { panel.querySelector('textarea').value = list.split(/[\s,;]+/).filter(Boolean).join('\n'); updateEstimate(); }
  };
  const veil = panel.querySelector('[data-veil]');
  const dialog = panel.querySelector('.dialog');
  const closeModal = () => { veil.hidden = true; panel.querySelector('[data-open]').focus(); };
  panel.querySelector('[data-close]').onclick = closeModal;
  panel.querySelector('[data-open]').onclick = () => { veil.hidden = false; refreshLists(false); panel.querySelector('[data-close]').focus(); };
  veil.onclick = event => { if (event.target === veil) closeModal(); };
  dialog.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.stopPropagation(); closeModal(); }
    if (event.key !== 'Tab') return;
    const focusable = [...dialog.querySelectorAll('button,input,select,textarea,a,summary')].filter(el => !el.disabled && el.getClientRects().length);
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && panel.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && panel.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  if (listData) {
    panel.querySelector('[data-caption]').textContent = (listData.archiveWarning ? localize(listData.archiveWarning) :
      localize('Kaydedilen liste · ' + listData.filename) + ' · ' + localize(listData.archiveNotice || 'Arşiv tarihindeki durum'));
    panel.querySelector('[data-caption]').classList.toggle('error', Boolean(listData.archiveWarning));
  }
  refreshLists();
  lockControls();


  async function readInstagramZip(file) {
    const read = blob => new Promise((resolve, reject) => {
      const reader = new FileReader();
      const timer = setTimeout(() => { reader.abort(); reject(new Error('Dosya okunamadı: ZIP’i yerel bir klasöre kopyalayıp yeniden seç.')); }, 20000);
      reader.onload = () => { clearTimeout(timer); resolve(reader.result); };
      reader.onerror = reader.onabort = () => { clearTimeout(timer); reject(new Error('ZIP dosyasına erişilemedi.')); };
      reader.readAsArrayBuffer(blob);
    });
    const tail = await read(file.slice(Math.max(0, file.size - 65557)));
    const view = new DataView(tail);
    let end = -1;
    for (let i = view.byteLength - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === view.byteLength) { end = i; break; }
    }
    if (end < 0) {
      // Download managers without the Instagram session save the login/password page under the .zip name.
      const head = new TextDecoder().decode(await read(file.slice(0, 512))).trimStart().toLowerCase();
      if (head.startsWith('<!doctype html') || head.startsWith('<html')) throw new Error('Bu dosya ZIP değil, Instagram’ın giriş veya şifre sayfası indirilmiş. İndirme bağlantısını Instagram’a giriş yaptığın tarayıcıda, indirme yöneticisi kullanmadan aç; şifre sorarsa gir ve ZIP’i yeniden indir.');
      throw new Error('Geçerli ZIP dizini bulunamadı.');
    }
    const count = view.getUint16(end + 10, true);
    const length = view.getUint32(end + 12, true);
    const offset = view.getUint32(end + 16, true);
    if (count === 65535 || length === 0xffffffff || offset === 0xffffffff) throw new Error('ZIP64 desteklenmiyor; yalnızca takipçi JSON dosyalarını normal ZIP olarak sıkıştır.');
    if (length > 20000000 || offset + length > file.size) throw new Error('ZIP dizini geçersiz veya çok büyük.');
    const directory = new DataView(await read(file.slice(offset, offset + length)));
    const files = {};
    const decoder = new TextDecoder();
    let pos = 0;
    for (let n = 0; n < count; n++) {
      if (pos + 46 > directory.byteLength || directory.getUint32(pos, true) !== 0x02014b50) throw new Error('ZIP dosya dizini bozuk.');
      const flags = directory.getUint16(pos + 8, true);
      const method = directory.getUint16(pos + 10, true);
      const compressed = directory.getUint32(pos + 20, true);
      const size = directory.getUint32(pos + 24, true);
      const nameLen = directory.getUint16(pos + 28, true);
      const extraLen = directory.getUint16(pos + 30, true);
      const commentLen = directory.getUint16(pos + 32, true);
      const local = directory.getUint32(pos + 42, true);
      const name = decoder.decode(new Uint8Array(directory.buffer, pos + 46, nameLen));
      pos += 46 + nameLen + extraLen + commentLen;
      if (!/(^|\/)(followers(_\d+)?|following)\.json$/.test(name)) continue;
      if (flags & 1) throw new Error('Şifreli ZIP desteklenmiyor.');
      if (size > 50000000 || compressed > 50000000) throw new Error('Takipçi JSON dosyası çok büyük.');
      files[name] = {dir: false, async: async () => {
        const header = new DataView(await read(file.slice(local, local + 30)));
        if (header.getUint32(0, true) !== 0x04034b50) throw new Error('ZIP başlığı bozuk.');
        const startOffset = local + 30 + header.getUint16(26, true) + header.getUint16(28, true);
        const bytes = await read(file.slice(startOffset, startOffset + compressed));
        if (method === 0) return decoder.decode(bytes);
        if (method !== 8) throw new Error('Desteklenmeyen ZIP sıkıştırma biçimi.');
        try {
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          return await new Response(stream).text();
        } catch (error) { throw new Error('ZIP açılamadı. Brave’i güncelle veya JSON dosyalarını sıkıştırmasız ZIP yap.'); }
      }};
    }
    return {files};
  }

  function clearListMemory() {
    for (const name of ['follow-studio-cache', 'follow-studio-run-summary', 'local-unfollow-job', 'follow-studio-order', 'follow-studio-mode']) GM_deleteValue(name);
    listData = null; runSummary = null; excluded = new Set();
    total = 0; completed = 0; elapsedOperations = 0; iframeUnavailable = false;
    activeTab = 'queue';
    panel.querySelector('textarea').value = '';
    panel.querySelector('[data-sort]').value = 'asc';
    panel.querySelector('[data-mode]').value = 'iframe';
    panel.querySelector('input[type=number]').value = '5';
    log.textContent = '';
    refreshLists();
  }
  panel.querySelector('[data-reset]').onclick = () => {
    if (running || loading) return;
    clearListMemory();
    panel.querySelector('[data-zip]').value = '';
    panel.querySelector('[data-caption]').textContent = localize('Liste hafızası silindi. Korunan ve dondurulmuş hesaplar saklandı. ZIP yükleyebilirsin.');
    panel.querySelector('[data-caption]').classList.remove('error');
    lockControls();
  };

  panel.querySelector('[data-zip]').onchange = async event => {
    if (running) { report('Önce çalışan işlemi durdur.'); return; }
    if (loading) return;
    const file = event.target.files[0];
    if (!file) return;
    loading = true;
    clearListMemory();
    lockControls();
    const caption = panel.querySelector('[data-caption]'); caption.classList.remove('error');
    const results = panel.querySelector('[data-results]');
    results.textContent = localize('ZIP okunuyor…');
    panel.querySelector('textarea').value = '';
    total = 0; completed = 0; elapsedOperations = 0;
    updateEstimate();
    try {
      const zip = await Promise.race([readInstagramZip(file), new Promise((resolve, reject) => setTimeout(() => reject(new Error('ZIP okuma 30 saniyede tamamlanamadı. Dosyayı yeniden seç.')), 30000))]);
      results.textContent = localize('Takipçi listeleri karşılaştırılıyor…');
      const files = Object.keys(zip.files).filter(name => !zip.files[name].dir);
      const followerFiles = files.filter(name => /(^|\/)followers(_\d+)?\.json$/.test(name));
      const followingFiles = files.filter(name => /(^|\/)following\.json$/.test(name));
      if (!followerFiles.length || followingFiles.length !== 1)
        throw new Error('followers_*.json ve following.json bulunamadı. Instagram arşivini JSON biçiminde indir.');
      const followers = new Set();
      let firstFollower = Infinity, lastFollower = 0;
      const following = new Map();
      const rows = data => Array.isArray(data) ? data : (data.relationships_following || data.relationships_followers || []);
      const entry = row => {
        const item = (row.string_list_data || [])[0] || {};
        const name = (item.value || row.title || (item.href || '').split('/').filter(Boolean).pop() || '').toLowerCase();
        if (!/^[a-z0-9._]{1,30}$/.test(name)) throw new Error('Arşivde beklenmeyen kullanıcı kaydı.');
        const media = (row.media_list_data || []).find(value => /profile|profil/i.test(value.title || value.label || '')) || {};
        const rawPhoto = row.profile_picture_url || row.profile_pic_url || item.profile_picture_url || media.uri || media.url || '';
        let photoUrl = '';
        try { const url = new URL(rawPhoto); if (['https:', 'http:'].includes(url.protocol)) photoUrl = url.href; } catch (error) {}
        return {name, timestamp: Number(item.timestamp) || 0, photoUrl};
      };
      for (const name of followerFiles) {
        for (const row of rows(JSON.parse(await zip.files[name].async('string')))) {
          const item = entry(row); followers.add(item.name);
          if (item.timestamp) { firstFollower = Math.min(firstFollower, item.timestamp); lastFollower = Math.max(lastFollower, item.timestamp); }
        }
      }
      for (const row of rows(JSON.parse(await zip.files[followingFiles[0]].async('string')))) {
        const item = entry(row);
        const previous = following.get(item.name);
        if (!previous) following.set(item.name, item);
        else if (item.timestamp > previous.timestamp) following.set(item.name, {...item, photoUrl: item.photoUrl || previous.photoUrl});
        else if (!previous.photoUrl) previous.photoUrl = item.photoUrl;
      }
      const followingTimes = [...following.values()].map(item => item.timestamp).filter(Boolean);
      const firstFollowing = followingTimes.length ? Math.min(...followingTimes) : 0;
      const archiveNotice = '';
      const unmatched = [...following.values()].filter(item => !followers.has(item.name))
        .sort((a,b) => (a.timestamp || Infinity) - (b.timestamp || Infinity) || a.name.localeCompare(b.name));
      const archiveWarning = followerCoverageWarning({items: unmatched, firstFollower, lastFollower});
      runSummary = null; GM_setValue('follow-studio-run-summary', null);
      listData = {items: unmatched, followers: followers.size, following: following.size, followerNames: [...followers], followingNames: [...following.keys()], followingItems: [...following.values()], firstFollower, lastFollower, firstFollowing, archiveWarning, archiveNotice, filename: file.name, importedAt: Date.now()};
      excluded = new Set();
      saveCache();
      const mutual = [...following.keys()].filter(name => followers.has(name)).length;
      caption.textContent = archiveWarning
        ? file.name + ' · ' + localize(archiveWarning)
        : localize(file.name + ` · Hafıza sıfırlandı · ${followers.size} takipçi · ${following.size} takip edilen · ${mutual} karşılıklı · ${unmatched.length} aday`);
      if (unmatched.some(item => followers.has(item.name))) throw new Error('Takipçi karşılaştırması doğrulanamadı.');
      caption.classList.toggle('error', Boolean(archiveWarning || archiveNotice));
      refreshLists();
      report(archiveWarning || `${queueItems().length} hesap işlem listesinde. Yalnızca yeni ZIP karşılaştırıldı; korunan hesaplar hariç tutuldu.`);
    } catch (error) { caption.textContent = localize(error.message); caption.classList.add('error'); refreshLists(); }
    finally { loading = false; lockControls(); }
  };

  panel.querySelector('[data-stop]').onclick = () => {
    running = false;
    const job = GM_getValue(key, null);
    if (job) GM_setValue(key, {...job, state: 'stopped'});
    report('Durduruldu. Gönderilmiş bir işlem geri alınmaz.');
  };
  async function runAccount(username) {
    let handle = null;
    let id = null;
    let job = null;
    const closeWorker = () => {
      if (handle) { try { handle.close(); } catch (error) {} handle = null; }
    };
    try {
      const preferredMode = panel.querySelector('[data-mode]').value;
      const modes = preferredMode === 'iframe' && !iframeUnavailable ? ['iframe', 'background'] : ['background'];
      for (const mode of modes) {
        if (!running) return null;
        id = crypto.randomUUID();
        GM_setValue(key, {id, username, state: 'running', progress: ''});
        const url = `https://www.instagram.com/${username}/?local_unfollow_job=${id}`;
        if (mode === 'iframe') {
          report(`${username}: arka planda iframe açılıyor…`);
          const frame = document.createElement('iframe');
          frame.title = localize('Follow Studio işlem alanı');
          frame.setAttribute('aria-hidden', 'true');
          frame.tabIndex = -1;
          frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:1100px;height:850px;opacity:0;pointer-events:none';
          frame.src = url;
          document.body.append(frame);
          handle = {close: () => frame.remove()};
        } else {
          report(`${username}: arka plan sekmesi açılıyor…`);
          handle = GM_openInTab(url, {active: false, insert: true, setParent: true});
        }
        const started = Date.now();
        const deadline = started + 65000;
        let lastProgress = '';
        let connected = false;
        while (running && Date.now() < deadline) {
          job = GM_getValue(key, null);
          if (!job || job.id !== id) return {state: 'skipped', message: username + ': işlem kesildi; atlandı'};
          if (job.progress) connected = true;
          if (job.progress && job.progress !== lastProgress) { report(`${username}: ${localize(job.progress)}`); lastProgress = job.progress; }
          if (job.state !== 'running') break;
          // Fallback only before the iframe worker acknowledges; it has not clicked anything yet.
          if (mode === 'iframe' && !connected && Date.now() - started >= 12000) break;
          await sleep(250);
        }
        if (!running) return null;
        if (job && job.id === id && job.state !== 'running') return job;
        GM_setValue(key, {id, username, state: 'stopped'});
        closeWorker();
        if (mode === 'iframe' && !connected) {
          iframeUnavailable = true;
          report(`${username}: iframe çalışmadı; bu çalışmanın kalanında arka plan sekmesi kullanılacak.`);
          continue;
        }
        return {state: 'skipped', outcome: 'not_found', message: username + ': profil yüklenemedi; dondurulmuş hesaplara taşınacak'};
      }
      return {state: 'skipped', outcome: 'not_found', message: username + ': profil yüklenemedi; dondurulmuş hesaplara taşınacak'};
    } catch (error) {
      const current = GM_getValue(key, null);
      if (current && current.id === id && current.state === 'running') GM_setValue(key, {...current, state: 'stopped'});
      return {state: 'skipped', message: `${username}: ${error.message}; atlandı`};
    } finally { closeWorker(); }
  }

  start.onclick = async () => {
    if (running) return;
    if (loading) return;
    const runList = activeTab;
    if (runList === 'protected') return;
    if (!listData || !Array.isArray(listData.followingNames) || (runList !== 'all' && (listData.archiveWarning || !Array.isArray(listData.followerNames)))) { report(listData && runList !== 'all' && listData.archiveWarning || 'Önce tüm zamanları içeren takipçi JSON ZIP’ini yükle.'); return; }
    let usernames;
    try {
      usernames = runList === 'all'
        ? allItems().map(item => item.name)
        : runList === 'frozen'
        ? frozenItems(true).map(item => item.name)
        : [...new Set(panel.querySelector('textarea').value.split(/[\s,;]+/).filter(Boolean).map(parseName))].filter(name => !protectedNow(name) && eligibleNow(name) && !Object.prototype.hasOwnProperty.call(frozenAccounts, name));
    } catch (e) { report(e.message); return; }
    if (!usernames.length) { report(runList === 'frozen' ? 'Bu bölümde yeniden denenebilecek uygun hesap yok.' : runList === 'all' ? 'Takipten çıkarılacak hesap yok.' : 'İşlem listesi boş. ZIP yükle veya Elle kullanıcı listesi gir bölümünü aç.'); return; }
    if (runList === 'all' && !window.confirm(localize(`${usernames.length} hesabın tamamı takipten çıkarılacak. Korunan ${Object.keys(GM_getValue(protectedKey, {})).length} hesap atlanacak. Bu işlem geri alınamaz. Devam edilsin mi?`))) return;
    const claimMode = runList === 'all' || (runList === 'frozen' && usernames.some(name => frozenAccounts[name]?.allMode)) ? 'all' : 'candidates';
    if (runList === 'queue') {
      const existing = new Map((listData && listData.items || []).map(item => [item.name, item]));
      listData = {...listData, items: usernames.map(name => existing.get(name) || {name, timestamp: 0}), excluded: []};
      excluded = new Set(); saveCache();
    }
    runSummary = {total: usernames.length, processed: 0, unfollowed: 0, failed: 0, already: 0, protected: 0, frozen: 0, list: runList, startedAt: Date.now()};
    GM_setValue('follow-studio-run-summary', runSummary);
    completed = 0; total = usernames.length; elapsedOperations = 0;
    updateEstimate();
    iframeUnavailable = false;
    running = true;
    lockControls();
    panel.querySelector('.activity').open = true;
    log.textContent = '';
    try {
      for (const username of usernames) {
        if (!running) break;
        if (!runEligible(username, runList)) { report(username + ': arşivde uygun aday değil; atlandı.'); completed++; recordOutcome({state:'skipped'}); updateEstimate(); continue; }
        if (protectedNow(username)) { report(username + ': korunan hesap, atlandı.'); completed++; recordOutcome({state: 'skipped', outcome: 'protected'}); updateEstimate(); continue; }
        const operationStart = Date.now();
        const job = await runAccount(username);
        if (!running || !job) break;
        elapsedOperations += Date.now() - operationStart; completed++; recordOutcome(job); updateEstimate();
        report(`${localize(job.message)} (${((Date.now() - operationStart) / 1000).toFixed(1)} sn)`);
        if (job.state === 'done') {
          removeFromMain(username);
          delete frozenAccounts[username]; saveFrozen();
        } else if (job.outcome === 'not_found') {
          moveToFrozen(username, job.message);
          report(username + ': ana listeden kaldırıldı; Dondurulmuş hesaplara taşındı.');
        }
        refreshLists(false);
        if (username !== usernames[usernames.length - 1]) {
          report('Seçilen işlemler arası bekleme…');
          const waitingStart = Date.now();
          while (running && Date.now() - waitingStart < Math.max(0, Number(panel.querySelector('input[type=number]').value) || 0) * 1000) await sleep(100);
        }
      }
    } catch (e) { report('Hata: ' + localize(e.message)); }
    finally { running = false; if (runSummary) { runSummary.finishedAt = Date.now(); GM_setValue('follow-studio-run-summary', runSummary); } total = 0; completed = 0; elapsedOperations = 0; refreshLists(); lockControls(); report('Çalışma sona erdi.'); }
  };
})();
