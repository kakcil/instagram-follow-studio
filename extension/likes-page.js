'use strict';

// Runs in Instagram's own JavaScript world. Instagram changes its query IDs
// between releases; this passes the IDs of the loaded release to likes.js.
document.addEventListener('follow-studio-query-ids', event => {
  const ids = {};
  for (const name of String(event.detail).split(',')) {
    try {
      const id = window.require(name + '_instagramRelayOperation');
      if (/^\d+$/.test(id)) ids[name] = id;
    } catch {}
  }
  document.dispatchEvent(new CustomEvent('follow-studio-query-ids-result', {detail: JSON.stringify(ids)}));
});
