// VibeDock kit: tells the VibeDock page whose game this is, and when somebody is really playing it. One line does it:
//
//   <script src="https://vibedock-games.vercel.app/kit.js" data-owner="G…"></script>
//
// `data-owner` is the public address that lists the game. A game that names nobody earns nothing, and neither does a listing
// made by anybody else, so nobody can earn from a stranger's link.
//
// The meter runs from the moment the pass is paid, menus too, while the tab is visible and somebody touched something in the
// last minute. Optional: tell it when the player has paused, and a pause is free:
//
//   <script>VibeDock.init({ isPlaying: () => game.state !== 'paused' })</script>
//
// Optional: add the word data-only, with the tag in the head right after the title, and the game runs only on VibeDock.
// Anywhere else it does not load; people see a card that brings them to it. It is a door, not a lock: a game that runs in a
// browser can be taken apart by somebody who knows how.
//
// The kit sends the owner's address and a yes or no, about once a second, to the page that frames the game, and nothing else: no wallet,
// no keys, no network requests. This file can also be copied next to the game.
(() => {
  const VERSION = 3, IDLE_MS = 60_000, SITE = 'https://vibedock-games.vercel.app';
  const tag = document.currentScript?.dataset ?? {};
  let owner = tag.owner || null, isPlaying = () => true, idleMs = IDLE_MS;
  let started = false, lastInput = 0;

  function init(game = {}) {
    ({ owner = owner, isPlaying = isPlaying, idleMs = idleMs } = game);
    if (started || window.parent === window) return;
    started = true;
    lastInput = performance.now();
    const touch = () => { lastInput = performance.now(); };
    // VibeDock focuses the game as the pass opens, so somebody who waited there is not taken for idle
    addEventListener('focus', touch);
    for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'])
      addEventListener(type, touch, { capture: true, passive: true });

    const padUsed = () => [...(navigator.getGamepads?.() ?? [])].some(p =>
      p && (p.buttons.some(b => b.pressed) || p.axes.some(a => Math.abs(a) > 0.3)));

    let said = null, saidAt = 0;
    const tick = () => {
      if (padUsed()) touch();
      let playing = false;
      try { playing = !!isPlaying(); } catch (e) { console.warn('[vibedock] isPlaying failed', e); }
      playing = playing && !document.hidden && performance.now() - lastInput < idleMs;
      // a change is told at once, so the meter starts and stops with the game; otherwise once a second is enough
      if (playing === said && performance.now() - saidAt < 1000) return;
      said = playing; saidAt = performance.now();
      // the message holds nothing private, so any framing page may read it
      window.parent.postMessage({ source: 'vibedock-kit', version: VERSION, playing, owner }, '*');
    };
    tick();
    setInterval(tick, 100);
  }

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/;
  // which site frames the game. Firefox has no ancestorOrigins, but it names the page that opened the frame. A browser that
  // tells neither, or a game that moved on to another page of its own, is given the benefit of the doubt
  const opener = document.referrer && new URL(document.referrer).origin;
  const host = window.parent === window ? null : location.ancestorOrigins?.[0] ?? (opener && opener !== location.origin ? opener : SITE);
  const here = host === SITE || (host && local.test(new URL(host).hostname)) || local.test(location.hostname);

  function sendToVibeDock() {
    const link = `${SITE}/#/find?link=${encodeURIComponent(location.origin + location.pathname)}`;
    const title = document.title;
    // everything after this script becomes hidden text, so none of the game loads. (window.stop() leaves Chrome never painting)
    document.write('<body><main id="vibedock-card"></main><plaintext style="display:none">');
    document.body.style.margin = '0';
    const page = document.getElementById('vibedock-card');
    page.style.cssText = 'min-height:100vh;display:grid;place-content:center;justify-items:center;gap:20px;padding:24px;box-sizing:border-box;background:#fffdf5;color:#1e293b;font:600 18px system-ui,sans-serif;text-align:center';
    const h = document.createElement('h1');
    h.textContent = title ? `${title} is on VibeDock` : 'This game is on VibeDock';
    h.style.cssText = 'margin:0;font-size:clamp(28px,6vw,52px);font-weight:800;line-height:1.05';
    const p = document.createElement('p');
    p.textContent = 'Pay only for the minutes you play. The maker gets paid.';
    p.style.margin = '0';
    const a = document.createElement('a');
    a.href = link; a.target = '_top'; a.textContent = 'Play it there';
    a.style.cssText = 'padding:14px 28px;border:2px solid #1e293b;border-radius:99px;background:#7443e8;color:#fff;text-decoration:none;box-shadow:4px 4px 0 #1e293b';
    page.append(h, p, a);
  }
  if ('only' in tag && !here) sendToVibeDock();
  else if (owner) init();

  window.VibeDock = { init, version: VERSION };
})();
