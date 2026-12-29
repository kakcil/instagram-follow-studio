'use strict';

// Removes the signed-in user's likes from one profile's posts and highlight
// stories, using the same requests Instagram's own page makes. No timers are
// used, because browsers slow them down in background worker tabs.
globalThis.FollowStudioLikes = (() => {
  // Fallbacks for queries the open page has not loaded yet.
  const queryIds = {
    PolarisProfilePostsTabContentQuery_connection: '30713472481587388',
    PolarisProfileStoryHighlightsTrayContentQuery: '29801247896135976',
    PolarisStoriesV3HighlightsPageQuery: '40631930563117703',
    PolarisAPIUnlikePostMutation: '29100661379564082',
    usePolarisStoriesV4LikeMutationUnlikeMutation: '29090384550662151'
  };
  const providers = ['PolarisProductTagIndicatorEnabled', 'PolarisLinksInMediaEnabled', 'PolarisMultiCaptionCarouselEnabled',
    'PolarisShortDramaEnabled', 'PolarisFeaturesViewCountEnabled', 'PolarisSEOIsCrawler', 'PolarisThreadsStyleCommentsEnabled',
    'PolarisReelsRecoDebugOverlayEnabled', 'PolarisIsMobileWeb', 'PolarisCommunityNoteStoriesLabelEnabled', 'PolarisLegalReportEnabled'];
  const provided = Object.fromEntries(providers.map(name => ['__relay_internal__pv__' + name + 'relayprovider', false]));
  const blocked = /feedback_required|checkpoint|challenge|login_required|rate.?limit|too many|try again later|wait a few minutes/i;
  const failure = (outcome, message) => Object.assign(new Error(message), {outcome});
  const unreadable = () => failure('likes_failed', 'beğeniler okunamadı; hesap atlandı');
  const restricted = () => failure('likes_restricted', 'Instagram beğeni işlemini kısıtladı; hesap atlandı');

  function pageSession() {
    const scripts = [...document.scripts].map(script => script.textContent).join('\n');
    const read = pattern => scripts.match(pattern)?.[1];
    const session = {
      dtsg: read(/"DTSGInit(?:ial)?Data",\[\],\{"token":"([^"]+)"/),
      lsd: read(/"LSD",\[\],\{"token":"([^"]+)"/),
      actor: read(/"IG_USER_EIMU":"(\d+)"/) || read(/"NON_FACEBOOK_USER_ID":"(\d+)"/),
      app: read(/"X-IG-App-ID":"(\d+)"/) || '936619743392459',
      userId: read(/"profile_id":"(\d+)"/) || read(/profilePage_(\d+)/),
      csrf: document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1]
    };
    if (!session.dtsg || !session.lsd || !session.actor || !session.csrf) throw unreadable();
    return session;
  }

  function liveQueryIds() {
    let ids = {};
    const receive = event => { try { ids = JSON.parse(event.detail); } catch {} };
    document.addEventListener('follow-studio-query-ids-result', receive);
    document.dispatchEvent(new CustomEvent('follow-studio-query-ids', {detail: Object.keys(queryIds).join(',')}));
    document.removeEventListener('follow-studio-query-ids-result', receive);
    return {...queryIds, ...ids};
  }

  // Instagram moves between profiles without loading a page, so the open
  // document can still carry the ID of a profile visited earlier.
  async function currentUserId(username) {
    let html;
    try {
      const response = await fetch('/' + username + '/', {credentials: 'same-origin'});
      if (response.status === 429) throw restricted();
      if (!response.ok) throw unreadable();
      html = await response.text();
    } catch (error) { throw error.outcome ? error : unreadable(); }
    const ids = new Set([...html.matchAll(/"profile_id":"(\d+)"/g)].map(match => match[1]));
    if (ids.size !== 1) throw unreadable();
    return [...ids][0];
  }

  async function clear(username, onProgress, {openPage = false} = {}) {
    const session = pageSession();
    if (openPage) session.userId = await currentUserId(username);
    const ids = liveQueryIds();

    // Instagram answers mutations sent to the query address with an empty "ok".
    async function request(name, variables, path = '/graphql/query') {
      let response, text, data;
      try {
        response = await fetch(path, {method: 'POST', credentials: 'same-origin', headers: {
          'content-type': 'application/x-www-form-urlencoded', 'x-ig-app-id': session.app,
          'x-fb-friendly-name': name, 'x-fb-lsd': session.lsd, 'x-csrftoken': session.csrf
        }, body: new URLSearchParams({av: session.actor, __a: '1', __user: '0', __comet_req: '7',
          fb_dtsg: session.dtsg, lsd: session.lsd, fb_api_caller_class: 'RelayModern', fb_api_req_friendly_name: name,
          server_timestamps: 'true', variables: JSON.stringify(variables), doc_id: ids[name]})});
        text = await response.text();
      } catch { throw unreadable(); }
      try { data = JSON.parse(text); } catch {}
      if (response.status === 429 || /\/(?:challenge|checkpoint|accounts\/login)/.test(response.url) ||
          (!data?.data && blocked.test(text.slice(0, 2000))) || blocked.test(JSON.stringify(data?.errors || ''))) throw restricted();
      if (!response.ok || !data?.data) throw unreadable();
      return data.data;
    }

    const liked = new Map();
    let posts = 0;
    let stories = 0;
    const scanned = () => onProgress(`Beğeniler taranıyor: ${posts} gönderi, ${stories} hikâye`);
    const nextCursor = (page, previous) => {
      if (!page) throw unreadable();
      if (!page.has_next_page) return null;
      if (!page.end_cursor || page.end_cursor === previous) throw unreadable();
      return page.end_cursor;
    };

    async function scanPosts() {
      let after = null;
      do {
        const result = await request('PolarisProfilePostsTabContentQuery_connection', {...provided, after, before: null,
          first: 33, last: null, username, data: {count: 33, include_reel_media_seen_timestamp: true,
            include_relationship_info: true, latest_besties_reel_media: true, latest_reel_media: true}});
        const page = result.xdt_api__v1__feed__user_timeline_graphql_connection;
        if (!Array.isArray(page?.edges)) throw unreadable();
        for (const {node} of page.edges) {
          posts++;
          if (node.has_liked === true) liked.set(String(node.pk), 'post');
        }
        after = nextCursor(page.page_info, after);
        await scanned();
      } while (after);
    }

    async function readHighlights(reels) {
      const result = await request('PolarisStoriesV3HighlightsPageQuery',
        {...provided, first: reels.length, initial_reel_id: reels[0], reel_ids: reels});
      const edges = result.xdt_api__v1__feed__reels_media__connection?.edges;
      if (!Array.isArray(edges)) throw unreadable();
      const read = new Set();
      for (const {node} of edges) {
        if (!reels.includes(node?.id) || !Array.isArray(node.items)) continue;
        read.add(node.id);
        stories += node.items.length;
        for (const item of node.items) if (item.has_liked === true) liked.set(String(item.pk), 'story');
      }
      await scanned();
      const missing = reels.filter(id => !read.has(id));
      if (missing.length && reels.length === 1) throw unreadable();
      for (const id of missing) await readHighlights([id]);
    }

    async function scanHighlights() {
      if (!session.userId) throw unreadable();
      const reels = [];
      let after = null;
      do {
        const result = await request('PolarisProfileStoryHighlightsTrayContentQuery',
          {user_id: session.userId, first: 50, after, max_highlights_to_fetch_on_pagination: 50});
        const page = result.xdt_api__v1__user_id__paginated_highlights_tray_connection ||
          result.highlights || Object.values(result).find(value => Array.isArray(value?.edges));
        if (!Array.isArray(page?.edges)) throw unreadable();
        reels.push(...page.edges.map(edge => edge.node.id));
        after = nextCursor(page.page_info, after);
      } while (after);
      const batches = [];
      const unique = [...new Set(reels)];
      while (unique.length) batches.push(unique.splice(0, 5));
      await Promise.all([0, 1].map(async () => {
        while (batches.length) await readHighlights(batches.shift());
      }));
    }

    await scanned();
    // Wait for both scans, so nothing is still running if one of them fails.
    const scans = await Promise.allSettled([scanPosts(), scanHighlights()]);
    const failed = scans.find(scan => scan.status === 'rejected');
    if (failed) throw failed.reason;

    let removed = 0;
    for (const [media, kind] of liked) {
      await onProgress(`Beğeniler kaldırılıyor: ${removed}/${liked.size}`, removed);
      const result = await request(kind === 'post' ? 'PolarisAPIUnlikePostMutation' : 'usePolarisStoriesV4LikeMutationUnlikeMutation',
        {input: {media_id: media}}, '/api/graphql');
      const confirmed = kind === 'post' ? result.xig_media_unlike?.media?.has_liked === false :
        result.xig_unsend_story_like?.status === true;
      if (!confirmed) throw failure('likes_failed', removed + ' beğeni kaldırıldı, sonraki doğrulanamadı; hesap atlandı');
      removed++;
    }
    return {removed, posts, stories};
  }

  // A button under the profile's own follow and message buttons. It never
  // changes the follow status.
  function attachProfile(currentName, findAction) {
    const {text: localize} = FollowStudioI18n;
    const host = document.createElement('div');
    host.id = 'follow-studio-profile-likes';
    const root = host.attachShadow({mode: 'open'});
    root.innerHTML = `
      <style>
        :host{display:block;margin-top:8px}
        div{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;font:14px system-ui,sans-serif}
        button{border:0;border-radius:12px;padding:0 16px;height:36px;font:600 14px system-ui,sans-serif;cursor:pointer;background:#363a45;color:#fff}
        button:hover{background:#454a57}
        button.armed,button.running{background:#d9304f}
        button:focus-visible{outline:2px solid #4a5df9;outline-offset:2px}
        span{color:#8b90a0}
      </style>
      <div><button type="button"></button><span role="status"></span></div>`;
    const button = root.querySelector('button');
    const status = root.querySelector('span');
    let shown = null;
    let run = null;
    let armed = false;
    let armedTimer;

    function render() {
      const running = Boolean(run?.running);
      button.classList.toggle('running', running);
      button.classList.toggle('armed', armed);
      button.textContent = localize(running ? 'Durdur' : armed ? 'Emin misin? Geri alınamaz' : 'Tüm beğenilerimi kaldır');
      status.textContent = !run || (!running && run.name !== shown) ? '' :
        (run.name === shown ? '' : '@' + run.name + ' · ') + localize(run.text);
    }

    function disarm() {
      clearTimeout(armedTimer);
      armed = false;
    }

    function place() {
      const name = currentName() || null;
      if (name !== shown) {
        shown = name;
        disarm();
        host.remove();
        render();
      }
      if (!name || host.isConnected) return;
      const action = findAction(name);
      const area = action && (action.closest('section') || action.parentElement?.parentElement);
      if (area) area.append(host);
    }

    async function start(name) {
      const current = run = {name, running: true, stopping: false, removed: 0, text: 'Beğeniler taranıyor: 0 gönderi, 0 hikâye'};
      render();
      try {
        const result = await clear(name, (text, removed = 0) => {
          if (current.stopping) throw failure('stopped', 'Durduruldu');
          current.removed = removed;
          current.text = text;
          render();
        }, {openPage: true});
        current.text = result.removed ? result.removed + ' beğeni kaldırıldı' :
          result.posts || result.stories ? `Beğenin yok: ${result.posts} gönderi, ${result.stories} hikâye tarandı` :
          'Görülebilen gönderi veya öne çıkan hikâye yok';
      } catch (error) {
        const reasons = {stopped: 'Durduruldu', likes_restricted: 'Instagram beğeni işlemini kısıtladı', likes_failed: 'Beğeniler okunamadı veya doğrulanamadı'};
        current.text = (reasons[error.outcome] || reasons.likes_failed) + ': ' + current.removed + ' beğeni kaldırıldı';
      } finally {
        current.running = false;
        render();
      }
    }

    button.onclick = () => {
      if (run?.running) {
        run.stopping = true;
        return;
      }
      const name = currentName();
      if (!name || name !== shown) return place();
      if (armed) {
        disarm();
        return start(name);
      }
      armed = true;
      armedTimer = setTimeout(() => { disarm(); render(); }, 5000);
      render();
    };
    addEventListener('beforeunload', event => { if (run?.running) event.preventDefault(); });
    render();
    place();
    setInterval(place, 500);
  }

  return {clear, attachProfile};
})();
