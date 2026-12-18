import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const project = new URL('../', import.meta.url);
const html = readFileSync(new URL('an-najah-4.html', project), 'utf8');
const bootstrap = html.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const script = readFileSync(new URL('assets/an-najah-v2.js', project), 'utf8');
const css = readFileSync(new URL('assets/an-najah-v2.css', project), 'utf8');
const headerSetup = script.match(/const header = [\s\S]*?(?=\/\/ Pointer depth)/)[0];
const splashSetup = script.match(/const siteContent = [\s\S]*?(?=\nfunction setMenu)/)[0];

function boot({ theme, seen, reduced = false, blockedStorage = false } = {}) {
  const classes = new Set();
  const timers = [];
  const content = { inert: true, removeAttribute: () => { content.inert = false; } };
  const root = {
    dataset: { theme: 'light' },
    classList: {
      contains: (name) => classes.has(name),
      add: (...names) => names.forEach((name) => classes.add(name)),
      remove: (...names) => names.forEach((name) => classes.delete(name))
    }
  };
  const storage = (value) => ({ getItem: () => { if (blockedStorage) throw new Error('Storage unavailable'); return value; } });
  vm.runInNewContext(bootstrap, {
    document: { documentElement: root, getElementById: () => content },
    localStorage: storage(theme), sessionStorage: storage(seen),
    matchMedia: () => ({ matches: reduced }),
    window: { setTimeout: (callback, delay) => { timers.push({ callback, delay }); } }
  });
  return { root, classes, timers, content };
}

test('first visit defaults to light and starts the logo splash', () => {
  const state = boot();
  assert.equal(state.root.dataset.theme, 'light');
  assert.ok(state.classes.has('splash-active'));
});

test('explicit saved dark preference is honored; invalid values use light', () => {
  assert.equal(boot({ theme: 'dark' }).root.dataset.theme, 'dark');
  assert.equal(boot({ theme: 'invalid' }).root.dataset.theme, 'light');
});

test('new page loads replay the splash; reduced motion still skips it', () => {
  assert.equal(boot({ seen: 'seen' }).classes.has('splash-active'), true);
  assert.equal(boot({ reduced: true }).classes.has('splash-active'), false);
});

test('blocked browser storage cannot prevent rendering', () => {
  assert.equal(boot({ blockedStorage: true }).root.dataset.theme, 'light');
});

test('splash watchdog releases the screen within 4600 ms', () => {
  const state = boot();
  assert.equal(state.timers[0].delay, 4600);
  state.timers[0].callback();
  assert.equal(state.classes.has('splash-active'), false);
  assert.equal(state.classes.has('has-js'), false);
  assert.equal(state.content.inert, false);
});

test('company-profile sections exist', () => {
  for (const id of ['tentang', 'program', 'fasilitas', 'galeri', 'karya-santriwati', 'kegiatan', 'kehidupan', 'faq', 'media-sosial', 'kontak']) {
    assert.ok(html.includes(`id="${id}"`), `Missing section: ${id}`);
  }
  assert.match(html, /Pelajaran Umum/);
  assert.ok((html.match(/<details /g) || []).length >= 5);
});

test('hero opens the registration dialog with the 2027 poster and form link', () => {
  const header = html.match(/<header\b[\s\S]*?<\/header>/)[0];
  const hero = html.match(/<section class="hero"[^>]*>[\s\S]*?<\/section>/)[0];
  const admissions = html.match(/<section class="admissions-section"[^>]*>[\s\S]*?<\/section>/)[0];
  const dialog = html.match(/<dialog[^>]*id="registrationDialog"[\s\S]*?<\/dialog>/)[0];
  assert.doesNotMatch(header, /registrationTrigger|registrationDialog/);
  assert.match(hero, /<button[^>]*id="registrationTrigger"[^>]*aria-controls="registrationDialog"[^>]*>\s*Pendaftaran Santriwati/);
  assert.match(dialog, /src="assets\/PENDAFTARAN-2027\.webp"/);
  assert.match(dialog, /class="registration-poster"[\s\S]*class="registration-copy"/);
  assert.match(dialog, /80% Tahfizhul Qur’an[\s\S]*20% Diniyah &amp; Umum/);
  assert.match(dialog, /datetime="2026-11-15"/);
  assert.match(dialog, /<footer class="registration-footer">\s*<a[^>]*href="https:\/\/bit\.ly\/annajahbatam2027">Daftar Online<\/a>/);
  assert.match(dialog, /aria-label="Perbesar poster"[\s\S]*class="registration-expand-icon"/);
  assert.match(dialog, /<form method="dialog">/);
  assert.ok(html.indexOf(admissions) > html.indexOf(hero));
  assert.ok(html.indexOf(admissions) < html.indexOf('<section class="identity-strip"'));
  assert.match(admissions, /SMP dan SMA khusus putri/);
  assert.match(admissions, /href="https:\/\/bit\.ly\/annajahbatam2027">Daftar Online/);
  assert.match(admissions, /aria-controls="registrationPosterPopup">\s*Lihat Poster/);

  let openRegistration;
  const posterTriggers = [];
  let toggleZoom;
  let opened = false;
  let posterOpened = false;
  let zoomPressed;
  const script = html.match(/<script>\s*(document\.getElementById\("registrationTrigger"\)[\s\S]*?)<\/script>/)[1];
  const elements = {
    registrationTrigger: { addEventListener: (event, callback) => {
      assert.equal(event, 'click');
      openRegistration = callback;
    } },
    registrationDialog: { showModal: () => { opened = true; } },
    registrationPosterPopup: { showModal: () => { posterOpened = true; } },
    registrationPosterZoom: {
      addEventListener: (_, callback) => { toggleZoom = callback; },
      setAttribute: (_, value) => { zoomPressed = value; },
      getAttribute: () => zoomPressed
    }
  };
  vm.runInNewContext(script, {
    document: {
      getElementById: (id) => elements[id],
      querySelectorAll: (selector) => {
        assert.equal(selector, 'button[aria-controls="registrationPosterPopup"]');
        return [admissions, dialog].map(() => ({
          addEventListener: (_, callback) => { posterTriggers.push(callback); }
        }));
      }
    }
  });
  openRegistration();
  assert.equal(opened, true);
  posterTriggers[0]();
  assert.equal(posterOpened, true);
  assert.equal(zoomPressed, 'false');
  toggleZoom();
  assert.equal(zoomPressed, 'true');
  posterOpened = false;
  posterTriggers[1]();
  assert.equal(posterOpened, true);
  assert.equal(zoomPressed, 'false');
});

test('internal links resolve and local visual assets exist', () => {
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(ids.has(anchor), anchor);
  for (const [, path] of html.matchAll(/(?:src|href)="(assets\/[^"?#]+)(?:\?[^"#]+)?"/g)) {
    assert.ok(existsSync(fileURLToPath(new URL(path, project))), path);
  }
});

test('activities use editable, undated copy and all new windows are protected', () => {
  assert.match(html, /data-editor-text="activity\.halaqah\.detail"/);
  assert.doesNotMatch(html, /dummy untuk pratinjau desain/);
  assert.doesNotMatch(html, /bukan akun resmi maahad/);
  for (const [link] of html.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
    assert.match(link, /rel="noopener noreferrer"/);
  }
});

function bootHeader(supported = true) {
  const classes = new Set();
  const sentinel = { id: 'headerSentinel' };
  const header = { classList: {
    add: (name) => classes.add(name),
    toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name)
  } };
  const state = { classes, sentinel };
  class Observer {
    constructor(callback, options) { state.update = callback; state.options = options; }
    observe(target) { state.target = target; }
  }
  vm.runInNewContext(headerSetup, {
    document: {
      getElementById: (id) => id === 'siteHeader' ? header : sentinel,
      // A tall hero must not make the top-of-page navigation opaque.
      querySelector: () => ({ clientHeight: 1500 })
    },
    window: supported ? { IntersectionObserver: Observer } : {},
    IntersectionObserver: Observer
  });
  return state;
}

test('header follows the top sentinel and resets when returning to the top', () => {
  const state = bootHeader();
  assert.equal(state.target, state.sentinel);
  assert.equal(state.options.threshold, 0);
  assert.match(html, /id="headerSentinel"\s+aria-hidden="true"/);
  state.update([{ isIntersecting: true }]);
  assert.equal(state.classes.has('is-scrolled'), false);
  state.update([{ isIntersecting: false }]);
  assert.equal(state.classes.has('is-scrolled'), true);
  state.update([{ isIntersecting: true }]);
  assert.equal(state.classes.has('is-scrolled'), false);
});

test('older browsers receive a readable solid navigation fallback', () => {
  assert.equal(bootHeader(false).classes.has('is-scrolled'), true);
});

function bootSplash({ photo = 'ready', reduced = false, legacyMediaQuery = false, missingImage = false } = {}) {
  const state = boot({ reduced });
  const timers = [];
  let now = 0;
  const motion = legacyMediaQuery
    ? { matches: reduced, addListener: (callback) => { state.changeMotion = callback; } }
    : { matches: reduced, addEventListener: (_name, callback) => { state.changeMotion = callback; } };
  const image = { decode: () => {
    if (photo === 'pending') return new Promise(() => {});
    return photo === 'failed' ? Promise.reject(new Error('Image failed')) : Promise.resolve();
  } };
  vm.runInNewContext(splashSetup, {
    root: state.root,
    document: { getElementById: () => state.content, querySelector: () => missingImage ? null : image },
    window: { setTimeout: (callback, delay) => { timers.push({ callback, at: now + delay }); } },
    motionPreference: motion,
    reduceMotion: reduced,
    Promise
  });
  async function flush() { for (let step = 0; step < 8; step++) await Promise.resolve(); }
  state.advance = async (duration) => {
    const end = now + duration;
    await flush();
    timers.sort((a, b) => a.at - b.at);
    while (timers.length && timers[0].at <= end) {
      const timer = timers.shift();
      now = timer.at;
      timer.callback();
      await flush();
      timers.sort((a, b) => a.at - b.at);
    }
    now = end;
    await flush();
  };
  state.motion = motion;
  return state;
}

test('splash holds for 2700 ms and unlocks only after its 740 ms exit', async () => {
  const state = bootSplash();
  await state.advance(2699);
  assert.equal(state.content.inert, true);
  assert.equal(state.classes.has('splash-leaving'), false);
  await state.advance(1);
  assert.ok(state.classes.has('splash-leaving'));
  assert.equal(state.content.inert, true);
  assert.equal(state.classes.has('page-ready'), false);
  await state.advance(739);
  assert.equal(state.content.inert, true);
  await state.advance(1);
  assert.equal(state.content.inert, false);
  assert.equal(state.classes.has('splash-active'), false);
  assert.ok(state.classes.has('page-ready'));
});

test('failed hero decoding does not block the normal splash exit', async () => {
  const state = bootSplash({ photo: 'failed' });
  await state.advance(3440);
  assert.equal(state.content.inert, false);
  assert.ok(state.classes.has('page-ready'));
});

test('a stalled image still releases the page after the bounded intro', async () => {
  const state = bootSplash({ photo: 'pending' });
  await state.advance(3099);
  assert.equal(state.classes.has('splash-leaving'), false);
  await state.advance(741);
  assert.equal(state.content.inert, false);
  assert.equal(state.classes.has('splash-active'), false);
});

test('official location, caretaker, and social channels are present', () => {
  assert.match(html, /Pondok Pesantren An Najah Batam, Tembesi, Kec\. Sagulung,\s+Kota Batam, Kepulauan Riau 29424/);
  assert.match(html, /Halaman%20SDN%20019/);
  assert.match(html, /Ust\. Said Salamah, S\.Pd\. M\.Pd/);
  assert.match(html, /google\.com\/maps\/embed\?pb=/);
  assert.match(html, /instagram\.com\/ppannajahbatam\//);
  assert.match(html, /whatsapp\.com\/channel\/0029VbB4FSZGpLHUtwvs5p0P/);
  assert.match(html, /facebook\.com\/p\/PP-An-Najah-Batam-100076337484506\//);
  assert.doesNotMatch(html, /youtube\.com/);
});

test('SEO metadata, favicon formats, and organization structured data are valid', () => {
  assert.match(html, /<title>Ma'had An-Najah Putri Batam \| Pendidikan SMP &amp; SMA<\/title>/);
  assert.match(html, /<meta name="robots" content="index, follow, max-image-preview:large"/);
  assert.equal((html.match(/<meta\s+name="description"/g) || []).length, 1);
  assert.equal((html.match(/<meta property="og:image"/g) || []).length, 1);

  const jsonLd = html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/);
  assert.ok(jsonLd, 'JSON-LD graph exists');
  const graph = JSON.parse(jsonLd[1])['@graph'];
  const website = graph.find((entity) => entity['@type'] === 'WebSite');
  const organization = graph.find((entity) => entity['@type'] === 'EducationalOrganization');
  assert.equal(website.publisher['@id'], organization['@id']);
  assert.equal(organization.name, "Ma'had An-Najah Putri Batam");
  assert.equal(organization.logo.width, 384);
  assert.equal(organization.logo.height, 384);
  assert.equal(organization.address.postalCode, '29424');
  assert.deepEqual(organization.telephone, ['+6282176491945', '+6285836870321']);
  assert.equal(organization.sameAs.length, 3);

  const png = readFileSync(fileURLToPath(new URL('assets/favicon-96.png', project)));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 96);
  assert.equal(png.readUInt32BE(20), 96);

  const ico = readFileSync(fileURLToPath(new URL('assets/favicon.ico', project)));
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 2);
  assert.deepEqual([ico[6], ico[22]], [48, 96]);
  for (const entry of [0, 1]) {
    const offset = 6 + entry * 16;
    const imageOffset = ico.readUInt32LE(offset + 12);
    assert.deepEqual([...ico.subarray(imageOffset, imageOffset + 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  }
});

test('mobile splash has viewport fallbacks and visible frame motion', () => {
  assert.match(css, /min-height:\s*100vh;\s*min-height:\s*100svh/);
  assert.match(css, /height:\s*min\(80vh, 660px\);\s*height:\s*min\(80dvh, 660px\)/);
  assert.match(css, /botanical-frame-left/);
  assert.match(css, /botanical-frame-right/);
  assert.match(script, /heroPhoto\?\.decode/);
  assert.match(script, /motionPreference\.addListener/);
});

test('mobile splash survives a missing hero image and legacy media-query listeners', async () => {
  const state = bootSplash({ missingImage: true, legacyMediaQuery: true });
  await state.advance(3440);
  assert.equal(state.content.inert, false);
  assert.ok(state.classes.has('page-ready'));
  assert.equal(typeof state.changeMotion, 'function');
});

test('reduced motion opens the page immediately', () => {
  const state = bootSplash({ reduced: true });
  assert.equal(state.content.inert, false);
  assert.ok(state.classes.has('page-ready'));
});

test('enabling reduced motion during the splash releases the page immediately', async () => {
  const state = bootSplash({ photo: 'pending' });
  state.motion.matches = true;
  state.changeMotion({ matches: true });
  assert.equal(state.content.inert, false);
  assert.equal(state.classes.has('splash-active'), false);
  await state.advance(4000);
  assert.equal(state.content.inert, false);
  assert.equal(state.classes.has('splash-leaving'), false);
});

test('video profil uses the supplied local MP4 asset', () => {
  assert.match(html, /id="profileVideo"[\s\S]*data-video-src="assets\/an_najah_batam_profile_video\.mp4"/);
  assert.ok(existsSync(fileURLToPath(new URL('assets/an_najah_batam_profile_video.mp4', project))));
  assert.match(html, /id="profileVideo"[\s\S]*preload="metadata"/);
});

test('gallery offers three photo collections with category-specific navigation', () => {
  const gallery = JSON.parse(html.match(/<script type="application\/json" id="galleryData">([\s\S]*?)<\/script>/)[1]);
  for (const category of ['halaqah', 'ukhuwah', 'belajar']) {
    assert.match(html, new RegExp(`data-gallery-group="${category}"`));
    assert.ok(gallery[category].photos.length >= 2);
  }
  assert.doesNotMatch(html, /data-gallery-group="ekstrakurikuler"/);
  assert.match(html, /Ekstrakurikuler/);
  assert.doesNotMatch(html, /Sains dan Eksplorasi/);
  assert.match(html, /id="galleryThumbnails"/);
  assert.match(script, /galleryCollections\[activeGalleryGroup\]\.photos/);
  assert.match(script, /JSON\.parse\(document\.getElementById\('galleryData'\)\.textContent\)/);
  assert.match(html, /id="galleryPhotoCaption"/);
  assert.match(script, /galleryPhotoCaption\.textContent = photo\.caption/);
});

test('showcase adds editable extracurricular and karya collections', () => {
  const showcase = JSON.parse(html.match(/<script type="application\/json" id="showcaseData">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(Object.keys(showcase), ['ekstrakurikuler', 'karya']);
  assert.match(html, /id="karya-santriwati"/);
  assert.match(html, /data-showcase-group="ekstrakurikuler"/);
  assert.match(html, /data-showcase-group="karya"/);
  assert.match(script, /showcaseCollections/);
  assert.match(css, /\.showcase-stage/);
  assert.match(html, /id="showcaseDialog"/);
  assert.doesNotMatch(html, /showcase-stage-action"[^>]*>Lihat lebih besar/);
  assert.match(script, /openShowcasePreview/);
  assert.match(script, /bindPinchZoom/);
});

test('facilities show independent multi-photo collections and visible captions', () => {
  const facilities = JSON.parse(html.match(/<script type="application\/json" id="facilityData">([\s\S]*?)<\/script>/)[1]);
  assert.deepEqual(Object.keys(facilities), ['dorm', 'class', 'library', 'worship']);
  assert.ok(facilities.library.photos.length >= 2);
  for (const [key, collection] of Object.entries(facilities)) {
    assert.match(html, new RegExp(`data-facility-group="${key}"`));
    assert.ok(collection.photos.every((photo) => photo.caption && photo.alt));
  }
  assert.match(html, /id="facilityPhotoCaption"/);
  assert.match(html, /id="facility-tab-dorm"[^>]*aria-selected="true"/);
  assert.match(html, /id="facilityDialog"/);
  assert.match(html, /id="facilityZoomIn"/);
  assert.match(script, /facilityPhotoSelector\.replaceChildren\(\)/);
  assert.match(script, /selectFacility\(document\.getElementById\('facility-tab-dorm'\)\)/);
  assert.match(css, /\.facility-image-open img\s*\{[^}]*object-fit:\s*contain/);
  assert.match(css, /\.facility-photo-choice img\s*\{[^}]*object-fit:\s*contain/);
});

function bootSwipe(move, pointerSupport = true) {
  const listeners = new Map();
  const surface = {
    addEventListener(name, callback) { listeners.set(name, callback); },
    setPointerCapture() {}
  };
  const swipeSetup = script.match(/function bindSwipeCarousel[\s\S]*?(?=\nconst facilityCollections)/)[0];
  vm.runInNewContext(`${swipeSetup}\nbindSwipeCarousel(surface, move)`, {
    surface, move, window: pointerSupport ? { PointerEvent: class {} } : {}, Date
  });
  return {
    fire(name, event) { listeners.get(name)?.(event); },
    click() {
      const result = { detail: 1, prevented: false, stopped: false,
        preventDefault() { this.prevented = true; },
        stopImmediatePropagation() { this.stopped = true; }
      };
      listeners.get('click')(result);
      return result;
    }
  };
}

test('photo stages advance by horizontal swipe without accidentally opening zoom', () => {
  const directions = [];
  const swipe = bootSwipe((direction) => directions.push(direction));
  swipe.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 180, clientY: 80 });
  swipe.fire('pointerup', { pointerId: 1, clientX: 100, clientY: 90 });
  assert.deepEqual(directions, [1]);
  assert.equal(swipe.click().prevented, true);
  swipe.fire('pointerdown', { pointerType: 'touch', pointerId: 2, clientX: 100, clientY: 80 });
  swipe.fire('pointerup', { pointerId: 2, clientX: 170, clientY: 82 });
  assert.deepEqual(directions, [1, -1]);
  swipe.fire('pointerdown', { pointerType: 'touch', pointerId: 3, clientX: 100, clientY: 80 });
  swipe.fire('pointerup', { pointerId: 3, clientX: 101, clientY: 80 });
  assert.equal(swipe.click().prevented, false);
});

test('vertical page scrolling and a one-photo facility remain clickable', () => {
  const directions = [];
  const swipe = bootSwipe((direction) => directions.push(direction));
  swipe.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 100, clientY: 40 });
  swipe.fire('pointerup', { pointerId: 1, clientX: 110, clientY: 130 });
  assert.deepEqual(directions, []);
  assert.equal(swipe.click().prevented, false);
  const single = bootSwipe(() => false);
  single.fire('pointerdown', { pointerType: 'touch', pointerId: 1, clientX: 150, clientY: 40 });
  single.fire('pointerup', { pointerId: 1, clientX: 60, clientY: 40 });
  assert.equal(single.click().prevented, false);
  assert.match(css, /\.gallery-stage\s*\{[^}]*touch-action:\s*pan-y/);
  assert.match(css, /\.facility-image-open\s*\{[^}]*touch-action:\s*pan-y/);
});

test('older touch-event browsers can swipe the photo carousel', () => {
  const directions = [];
  const swipe = bootSwipe((direction) => directions.push(direction), false);
  swipe.fire('touchstart', { touches: [{ clientX: 200, clientY: 80 }] });
  swipe.fire('touchend', { changedTouches: [{ clientX: 100, clientY: 85 }] });
  assert.deepEqual(directions, [1]);
  assert.equal(swipe.click().stopped, true);
});
