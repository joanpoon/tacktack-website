/* Tack, tack! site script: product data refresh, shop filters, product page, WhatsApp links.
   Every page is pre-rendered by scripts/build-pages.py (English at /…, 繁中 at /zh/…); this script only
   enhances it: it refreshes grids / stock / buttons if data/products.json changed after the last build,
   runs the shop filters, and fills in the generic /product/?slug= page.
   Product data: /data/products.json. Settings: /assets/js/config.js. UI text: /assets/js/strings.js */
(function () {
  "use strict";
  var C = window.TT_CONFIG, S = window.TT_STRINGS;
  var ZH = /^\/zh(\/|$)/;
  var lang = ZH.test(location.pathname) ? "zh" : "en";   // the language comes from the address: /zh/… is 繁中
  var page = document.body.getAttribute("data-page") || "";
  var DATA = null, PRODUCTS = [], ALL = [];
  var IMG = {};   // responsive AVIF/WebP/JPG candidates from /assets/img-variants.json
  var renderers = [];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function T() { return S[lang]; }
  function L(o) { return o ? (typeof o === "string" ? o : (o[lang] || o.en || "")) : ""; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function money(n) { return "HK$" + Number(n || 0).toLocaleString("en-US"); }
  function todayHK() { try { return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hong_Kong" }).format(new Date()); } catch (e) { return new Date().toISOString().slice(0, 10); } }
  var TODAY = todayHK();
  function daysBetween(a, b) { return Math.round((Date.parse(b) - Date.parse(a)) / 86400000); }
  function slugify(s) { return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return String(h); }

  /* ---------------- language ---------------- */
  function lp(path) { return (lang === "zh" ? "/zh" : "") + path; }
  function withLang(href) {   // an internal link in the current language
    try {
      var u = new URL(href, location.origin);
      if (u.origin !== location.origin || /^\/(assets|data)\//.test(u.pathname) || /\.[a-z0-9]{2,12}$/i.test(u.pathname)) return href;
      return lp(u.pathname.replace(ZH, "/")) + u.search + u.hash;
    } catch (e) { return href; }
  }
  function altUrl() {   // this page in the other language (keeps shop filters)
    var p = location.pathname;
    return (ZH.test(p) ? p.replace(ZH, "/") : "/zh" + p) + location.search + location.hash;
  }

  /* ---------------- WhatsApp ---------------- */
  function wa(text) { return "https://wa.me/" + C.WHATSAPP_NUMBER + (text ? "?text=" + encodeURIComponent(text) : ""); }
  function waStatic() {
    $$("[data-wa]").forEach(function (a) {
      a.href = wa(T().wa.msgGeneral);
      a.target = "_blank"; a.rel = "noopener";
    });
    $$("[data-wa-display]").forEach(function (el) { el.textContent = C.WHATSAPP_DISPLAY; });
  }
  function pageUrl(p) { return C.SITE_URL + lp("/item/" + p.slug + "/"); }
  function preorderOpen(p) { return state(p).st === "on-hold" && !!p.preorderOpen; }   // HK piece is on hold; more can still be pre-ordered
  function waSku(p) { return p && p.hidePublicSku ? "" : ((p && p.sku) || ""); }
  function inquire(p) { return !!(p && p.inquire); }
  function hasPublicPrice(p) { return !!(p && p.price != null && p.price !== "" && !isNaN(+p.price) && +p.price > 0); }
  function waPref() {
    var el = document.querySelector("[data-fulfil-pref]:checked") || document.querySelector("[data-fulfil-pref]");
    return el ? el.value : "";
  }
  function waExtra(p) {
    var bits = [], st = state(p).st, w = T().wa;
    if (st !== "sold" && hasPublicPrice(p)) bits.push(money(p.price));
    var grade = gradeLabel(p);
    if (!grade) {
      var shown = document.querySelector(".grade-row > span");
      if (shown && shown.textContent) grade = shown.textContent.trim();
    }
    if (grade) bits.push(grade);
    var variant = L(p.variantLabel) || L(p.colour); if (variant) bits.push(variant);
    var pref = waPref();
    if (pref === "pickup") bits.push(w.prefPickup);
    else if (pref === "delivery") bits.push(w.prefDelivery);
    else if (st !== "sold") bits.push(w.prefUnsure);
    return bits.join(" · ");
  }
  function waFor(p) {
    var st = state(p).st, w = T().wa, name = L(p.name), extra = waExtra(p);
    if (st === "sold") return { href: wa(w.msgSold(name, pageUrl(p), extra)), label: w.askSold };
    if (inquire(p)) return { href: wa(w.msgInquire(name, pageUrl(p), extra)), label: w.askInquire };
    if (preorderOpen(p) || st === "pre-order") return { href: wa(w.msgPreorder(name, pageUrl(p), extra)), label: w.askPreorder };
    if (st === "on-hold") return { href: wa(w.msgHold(name, pageUrl(p), extra)), label: w.askHold };
    return { href: wa(w.msg(name, pageUrl(p), extra)), label: w.ask };
  }
  var WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z"/></svg>';
  var SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>';

  /* ---------------- product helpers (same markup as scripts/build-pages.py) ---------------- */
  function state(p) {
    // Public availability only: available, pre-order, inquire, on-hold or sold. No counts.
    // inquire keeps the Inquire now button. It is not a pre-order and not the reserve button.
    var s = p.status;
    if (s === "sold" || s === "on-hold" || s === "pre-order" || s === "inquire") return { st: s };
    if (inquire(p)) return { st: "inquire" };
    return { st: "available" };
  }
  function colourWord(p) { return L(p.colour) || L(p.name); }
  function gradeKey(p) {
    var g = (p.condition || {}).grade;
    return g === "open-box" ? "brand-new" : (g || "");
  }
  function statusWord(st) {
    if (st === "available") return lang === "zh" ? "現貨" : "Available";
    if (st === "inquire") return T().inquire;
    if (st === "pre-order") return T().badge.preorder;
    if (st === "sold") return T().badge.sold;
    if (st === "on-hold") return T().badge.hold;
    return st;
  }
  function gradeWord(g) {
    var row = T().grades[g];
    return row ? row[0] : "";
  }
  // Same labels as the static colour row on each PDP. Only products that share variantGroup.
  function colourLabel(x, mates) {
    var custom = L(x.variantLabel);
    var st = state(x).st;
    var colour = custom || colourWord(x);
    var same = mates.filter(function (y) { return (L(y.variantLabel) || colourWord(y)) === colour; });
    var mixed = same.some(function (y) { return state(y).st === "sold"; }) && same.some(function (y) { return state(y).st !== "sold"; });
    var bit;
    if (custom) bit = st === "sold" ? T().badge.sold : (hasPublicPrice(x) ? money(x.price) : statusWord(st));
    else if (same.length < 2 || same.filter(function (y) { return state(y).st === st; }).length === 1) bit = statusWord(st);
    else {
      var g = gradeKey(x);
      bit = (g && same.filter(function (y) { return gradeKey(y) === g; }).length === 1) ? gradeWord(g) : statusWord(st);
    }
    if (mixed) bit += " · " + T().unitNote;
    return colour + " · " + bit;
  }
  function colourNav(p) {
    if (!p.variantGroup) return "";
    var mates = PRODUCTS.filter(function (x) { return x.variantGroup === p.variantGroup; });
    mates.sort(function (a, b) {
      var d = (a.variantOrder || 0) - (b.variantOrder || 0);
      return d || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
    });
    if (mates.length < 2) return "";
    return '<nav class="pay-chips" data-colour-nav aria-label="' + esc(T().labels.colour) + '">' + mates.map(function (x) {
      return '<a class="chip" href="' + url(x) + '"' + (x.slug === p.slug ? ' aria-current="page"' : "") + ">" + esc(colourLabel(x, mates)) + "</a>";
    }).join("") + "</nav>";
  }
  // New from the drop (dropDate at DROP_HOUR HKT) until the next weekly drop; no date, no badge. Same as is_new() in build-pages.py.
  function dropStart(p) {
    var day = p.newFrom || p.dropDate;   // newFrom: already live, but the NEW tag waits for a later drop
    if (!day || !/^\d{4}-\d\d-\d\d$/.test(day)) return NaN;
    var h = C.DROP_HOUR == null ? 20 : C.DROP_HOUR;
    return Date.parse(day + "T" + (h < 10 ? "0" : "") + h + ":00:00+08:00");
  }
  function isNew(p, now) {
    var t0 = dropStart(p); if (isNaN(t0)) return false;
    var t = now == null ? Date.now() : now;
    return t >= t0 && t < t0 + (C.NEW_DAYS || 7) * 86400000;
  }
  var MIN_CAT = C.MIN_CATEGORY_PIECES || 2;
  function catLive(c) { return PRODUCTS.filter(function (p) { return (p.category || "other") === c && state(p).st !== "sold"; }).length; }   // same as cat_live()
  function catShown(c) { return catLive(c) >= MIN_CAT; }
  function renderCatLinks() {   // footer category links: hidden until a category has MIN_CATEGORY_PIECES live pieces
    $$("[data-cat-link]").forEach(function (li) { var on = catShown(li.getAttribute("data-cat-link")); if (li.hidden === on) li.hidden = !on; });
  }
  function badges(p) {
    var s = state(p), B = T().badge, out = [];
    if (s.st === "sold") out.push(["sold", B.sold]);
    else if (s.st === "on-hold") { out.push(["hold", B.hold]); if (p.preorderOpen) out.push(["preorder", B.preorder]); }
    else if (s.st === "pre-order") out.push(["preorder", B.preorder]);
    else if (isNew(p)) out.push(["new", B.neu]);
    else if (s.st === "available" || s.st === "inquire") out.push(["available", s.st === "inquire" ? T().inquire : B.available]);
    return '<div class="badges">' + out.map(function (b) { return '<span class="badge badge-' + b[0] + '">' + esc(b[1]) + "</span>"; }).join("") + "</div>";
  }
  function brandLabel(key) {
    var info = DATA && DATA.brands && DATA.brands[key];
    var n = info && info.name;
    return (n && L(n)) || key || "";
  }
  function kicker(p) {
    var label = brandLabel(p.brand), designer = p.designer || "";
    // Display names that already name the designer (Isamu Noguchi AKARI) stay one line.
    if (label && designer && label.toLowerCase().indexOf(designer.toLowerCase()) < 0) return label + " · " + designer;
    return label || designer;
  }
  function cardNote(p) { return L(p.cardNote); }
  function dealerNote(p) {   // brands[name].officialDealer in products.json; every status, including sold
    var info = DATA && DATA.brands && p.brand && DATA.brands[p.brand];
    var text = L(info && info.officialDealer);
    if (!text) return "";
    return '<p class="official-dealer" lang="' + (lang === "zh" ? "zh-Hant-HK" : "en") + '">' + esc(text) + "</p>";
  }
  function photo(p, i) { return (p.photos && p.photos[i || 0]) || "/assets/brand/mark.svg"; }
  function url(p) { return lp("/item/" + p.slug + "/"); }
  function alt(p) { return isPlaceholder(photo(p)) ? L(p.name) + (lang === "zh" ? "（示意插圖）" : " (illustration)") : (L(p.photoAlt) || L(p.name)); }
  function isPlaceholder(src) { return /placeholder-\d/.test(src); }
  var CARD_SIZES = "(min-width: 1100px) 300px, (min-width: 760px) 31vw, 48vw", GALLERY_SIZES = "(min-width: 900px) 52vw, 100vw";
  function srcset(src, sizes) {   // fallback when a photo has no generated variants yet
    var m = /^(\/assets\/products\/[^\/]+\/)([^\/]+\.jpg)$/.exec(src || "");
    return m ? ' srcset="' + m[1] + "m/" + m[2] + " 600w, " + src + ' 1200w" sizes="' + sizes + '"' : "";
  }
  // AVIF, then WebP, then a resized JPG (the original file stays the img src). Same markup scripts/optimise-images.py writes.
  function picture(src, sizes, attrs) {
    var v = IMG[src], sizesAttr = sizes ? ' sizes="' + sizes + '"' : "";
    if (!v || !v.avif) return "<img" + attrs + ' src="' + esc(src) + '"' + srcset(src, sizes) + ">";
    return '<picture><source type="image/avif" srcset="' + v.avif + '"' + sizesAttr + '>' +
      '<source type="image/webp" srcset="' + v.webp + '"' + sizesAttr + '>' +
      '<img' + attrs + ' src="' + esc(src) + '" srcset="' + v.jpg + '"' + sizesAttr + "></picture>";
  }
  function heroPhoto(p) { var ph = p.photos || [], n = p.heroPhoto || 1; return n > 0 && n <= ph.length ? ph[n - 1] : photo(p); }   // same as hero_photo()
  function sizeCm(p) { var d = p.dimensions || {}; return p.category === "lighting" ? (d.dia || d.w || 0) : 0; }   // round shades only, same as size_cm()
  // Homepage size-guide set, copied from #size-guide (shapes to scale). No selling status.
  // TT_AKARI_SIZE_ROW is assigned at the bottom of this file, before chrome() runs.
  function sizeRow(p, current) {   // same as size_row() in build-pages.py, plus the locked AKARI set
    var AKARI_SIZE_ROW = window.TT_AKARI_SIZE_ROW || { en: "", zh: "" };
    if (p.brand === "AKARI" && AKARI_SIZE_ROW[lang]) {
      var row = AKARI_SIZE_ROW[lang].replace(/ aria-current="page"/g, "");
      var href = current ? url(current) : "";
      if (href && row.indexOf('href="' + href + '"') >= 0)
        row = row.replace('href="' + href + '"', 'href="' + href + '" aria-current="page"');
      return row;
    }
    if (p.sizeGuide === false) return "";   // different models under one brand are not a size range
    // Archive slugs (-sold) stay off this row so a size is not listed twice. Chips never say Sold.
    var same = PRODUCTS.filter(function (x) { return x.brand === p.brand && x.model && x.sizeGuide !== false && sizeCm(x) && !/-sold$/.test(x.slug); })
      .sort(function (a, b) { return sizeCm(a) - sizeCm(b) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0); });
    var uniq = same.map(sizeCm).filter(function (v, i, arr) { return arr.indexOf(v) === i; });
    if (uniq.length < 2) return "";
    var big = Math.max.apply(null, uniq);
    return '<div class="sg-row">' + same.map(function (x) {
      var price = state(x).st === "sold" ? "" : (inquire(x) && !hasPublicPrice(x) ? T().inquire : money(x.price));
      return '<a class="sg-item" href="' + url(x) + '"' + (current && x.slug === current.slug ? ' aria-current="page"' : "") + '><span class="sg-shade" style="width:' + Math.round(100 * sizeCm(x) / big) + '%" aria-hidden="true"></span>' +
        "<strong>" + esc(x.model) + "</strong><span>Ø" + sizeCm(x) + " cm</span>" + (price ? '<span class="sg-price">' + esc(price) + "</span>" : "") + "</a>";
    }).join("") + "</div>";
  }
  function pdpTrust(p) {   // same as pdp_trust() in build-pages.py
    var tr = T().trust, g = (p.condition || {}).grade; if (g === "open-box") g = "brand-new";
    var items = (g === "brand-new" ? [tr.neu] : []).concat([tr.genuine, tr.pickup, tr.photos]);
    return '<ul class="pdp-trust">' + items.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
  }
  function altN(p, i) {   // same as alt_n() in build-pages.py: alt text for photo i
    if (!i) return alt(p);
    var lst = (p.photoAlts && p.photoAlts[lang]) || [];
    return lst[i] || (alt(p) + T().photoMore(i + 1));
  }
  function thumb(src) { return String(src).replace(/^(\/assets\/products\/[^\/]+\/)([^\/]+\.jpg)$/, "$1t/$2"); }   // same as thumb() in build-pages.py
  function fitAttr(p) { return p.photoFit === "contain" ? ' class="fit-contain"' : ""; }
  function photoBox(p) { return p.photoFit === "contain" ? ' width="1400" height="1400"' : ' width="800" height="1000"'; }
  function notices(keys) {   // same as notices() in build-pages.py
    var N = T().notices; keys = (keys || []).filter(function (k) { return N[k]; });
    return keys.length ? '<ul class="notices">' + keys.map(function (k) { return '<li data-notice="' + esc(k) + '">' + esc(N[k]) + "</li>"; }).join("") + "</ul>" : "";
  }
  function gallery(p, photos) {   // same markup as gallery() in build-pages.py
    var t = T(), n = photos.length;
    var eager = ' loading="eager" fetchpriority="high"', lazy = ' loading="lazy" decoding="async"';
    if (n === 1) return '<div class="gallery-main">' + picture(photos[0], GALLERY_SIZES, ' id="main-photo"' + fitAttr(p) + ' alt="' + esc(alt(p)) + '"' + photoBox(p) + eager) + "</div>";
    var slides = photos.map(function (ph, i) {
      return picture(ph, GALLERY_SIZES, (i === 0 ? ' id="main-photo"' : "") + fitAttr(p) + ' alt="' + esc(altN(p, i)) + '"' + photoBox(p) + (i === 0 ? eager : lazy));
    }).join("");
    return '<div class="gallery"><div class="gallery-main gallery-track" id="gallery" tabindex="0" role="region" aria-label="' + esc(t.gallery) + '">' + slides +
      '</div><span class="gallery-count" aria-hidden="true">1 / ' + n + "</span></div>" +
      '<div class="thumbs">' + photos.map(function (ph, i) {
        return '<button type="button" data-slide="' + i + '" aria-current="' + (i === 0) + '" aria-label="' + esc(t.photoN(i + 1, n)) + '">' + picture(thumb(ph), "76px", ' alt="" width="80" height="100" decoding="async"') + "</button>";
      }).join("") + "</div>";
  }
  function brandUrl(b) { var info = DATA && DATA.brands && DATA.brands[b]; return lp("/brand/" + ((info && info.slug) || slugify(b)) + "/"); }
  function cardStatus(p) {
    var st = state(p).st;
    if (st === "sold") return T().badge.sold;
    if (st === "on-hold") return T().badge.hold;
    if (st === "pre-order" || preorderOpen(p)) return T().badge.preorder;
    if (inquire(p)) return T().inquire;
    return T().badge.available;
  }
  function card(p, eager) {
    var s = state(p), note = cardNote(p), grade = gradeLabel(p);
    return '<article class="card' + (s.st === "sold" ? " is-sold" : "") + '"><a href="' + url(p) + '">' +
      '<div class="card-media">' + picture(photo(p), CARD_SIZES, fitAttr(p) + ' alt="' + esc(alt(p)) + '"' + photoBox(p) + (eager ? "" : ' loading="lazy"') + ' decoding="async"') + badges(p) + "</div>" +
      '<div class="card-body">' + (kicker(p) ? '<p class="card-kicker">' + esc(kicker(p)) + "</p>" : "") + '<h3 class="card-title">' + esc(L(p.name)) + "</h3>" +
      (grade ? '<p class="card-grade">' + esc(grade) + "</p>" : "") +
      (note ? '<p class="card-condition">' + esc(note) + "</p>" : "") +
      (s.st === "sold" ? "" : '<p class="card-status">' + esc(cardStatus(p)) + "</p>") +
      '<p class="card-price">' + priceHtml(p) + "</p></div></a></article>";
  }
  /* sig(): a fingerprint of what a grid shows. The build writes the same value into data-sig, so a pre-rendered grid is
     only re-drawn when products.json (or the date, for NEW THIS WEEK) has changed since the last build. */
  // a sold piece shows only "Sold", never its price (same as price_html() in build-pages.py)
  function priceHtml(p) {
    if (state(p).st === "sold") return '<span class="sold-label">' + esc(T().badge.sold) + "</span>";
    if (inquire(p) && !hasPublicPrice(p)) return "<span>" + esc(T().inquire) + "</span>";
    return "<span>" + money(p.price) + "</span>" + (p.retailPrice ? '<span class="retail">' + esc(T().retail(money(p.retailPrice))) + "</span>" : "");
  }
  // condition: grade chip, open-box note, condition notes, final-sale line (same as build-pages.py)
  var COND_NOTE_KEYS = ["flaws", "parts", "box", "electrics", "mark", "year"];
  function gradeOf(p) { var g = (p.condition || {}).grade || ""; return g === "open-box" ? "brand-new" : g; }
  function openBox(p) { var c = p.condition || {}; return gradeOf(p) === "brand-new" && (!!c.openBox || c.grade === "open-box"); }
  function gradeLabel(p) { var g = gradeOf(p), t = T(); if (!t.grades[g]) return ""; return openBox(p) ? t.openBox[0] : t.grades[g][0]; }
  function gradeChip(p) { var l = gradeLabel(p); return l ? '<a class="grade-chip" href="' + lp("/condition/") + '" aria-label="' + esc(T().chipAria(l)) + '">' + esc(l) + "</a>" : ""; }
  // Brand pages and /condition/ on every PDP (same links build-pages.py should emit). Display names match the shop page.
  // designer hub pages (data/designers.json; same line scripts/build-lists.py writes into the pre-rendered PDP)
  var DESIGNER_PAGES = { "Isamu Noguchi": ["isamu-noguchi", "野口勇"], "Verner Panton": ["verner-panton", "Verner Panton"], "Yoshitomo Nara": ["yoshitomo-nara", "奈良美智"] };
  function designerLink(p) {
    var d = p && DESIGNER_PAGES[p.designer]; if (!d) return "";
    return '<br><span class="designer-links">' + (lang === "zh" ? "設計師故事： " : "Designer story: ") + '<a href="' + lp("/designer/" + d[0] + "/") + '">' + esc(lang === "zh" ? d[1] : p.designer) + "</a></span>";
  }
  function discoverLinks(p) {
    var t = T(), zh = lang === "zh";
    var brands = [
      ["&Tradition", "andtradition", "&Tradition"],
      ["Isamu Noguchi AKARI", "isamu-noguchi-akari", "野口勇 Isamu Noguchi AKARI"],
      ["NouNou", "nounou", "NouNou"],
      ["DULTON", "dulton", "DULTON"],
      ["Heller", "heller", "Heller"],
      ["Herman Miller", "herman-miller", "Herman Miller"],
      ["HAY", "hay", "HAY"],
      ["Yoshitomo Nara", "yoshitomo-nara", "奈良美智"]
    ];
    var bits = brands.map(function (b) { return '<a href="' + lp("/brand/" + b[1] + "/") + '">' + esc(zh ? b[2] : b[0]) + "</a>"; });
    var label = zh ? "按設計師及品牌： " : "By designer & brand: ";
    return '<p class="muted shop-browse">' + label.replace("&", "&amp;") + bits.join(" · ") + designerLink(p) + "<br>" +
      '<a href="' + lp("/condition/") + '">' + esc(t.condGuide) + "</a> · " +
      '<a href="' + lp("/contact/") + '">' + esc(t.contact) + "</a></p>";
  }
  function condNotes(p) {
    var c = p.condition || {}, lab = T().condNotes;
    var rows = COND_NOTE_KEYS.filter(function (k) { return L(c[k]); });
    return rows.length ? '<h3 class="cond-notes-h">' + esc(lab.title) + '</h3><dl class="specs cond-notes">' + rows.map(function (k) { return "<dt>" + esc(lab[k]) + "</dt><dd>" + esc(L(c[k])) + "</dd>"; }).join("") + "</dl>" : "";
  }
  function finalNote(p) { return state(p).st === "sold" ? "" : '<p class="final-note">' + esc(T().finalNote) + "</p>"; }
  function uniqueDetails(p) {
    var details = (p.details && (p.details[lang] || p.details.en)) || [];
    var seen = {};
    function norm(s) { return String(s || "").replace(/\s+/g, " ").trim().toLowerCase(); }
    (p.notices || []).forEach(function (k) { if (T().notices[k]) seen[norm(T().notices[k])] = 1; });
    var c = p.condition || {};
    COND_NOTE_KEYS.forEach(function (k) { if (L(c[k])) seen[norm(L(c[k]))] = 1; });
    if (L(c.notes)) seen[norm(L(c.notes))] = 1;
    var desc = norm(L(p.description));
    var specs = [p.designer, L(p.year), L(p.material), L(p.origin), specDims(p), p.model, L(p.colour), p.dimensions && p.dimensions.weightKg ? String(p.dimensions.weightKg) : ""];
    specs.forEach(function (v) { if (v) seen[norm(v)] = 1; });
    return details.filter(function (d) {
      var n = norm(d);
      if (!n || seen[n]) return false;
      if (specs.some(function (v) { return v && norm(v).length >= 6 && n.indexOf(norm(v)) >= 0; })) return false;
      if (desc && n.length >= 12 && desc.indexOf(n) >= 0) return false;
      var words = n.split(" ").filter(function (w) { return w.length > 3; });
      if (desc && words.length >= 3 && words.filter(function (w) { return desc.indexOf(w) >= 0; }).length >= Math.ceil(words.length * 0.7)) return false;
      var hay = desc + " " + specs.map(norm).join(" ");
      if (["漆面聚碳酸酯", "polycarbonate", "ø16", "29.5"].some(function (tok) { return hay.indexOf(tok) >= 0 && n.indexOf(tok) >= 0; })) return false;
      var rest = n;
      specs.forEach(function (v) { if (v) rest = rest.split(norm(v)).join(" "); });
      rest = rest.replace(/[≈øØ×x,.\-–—]/g, " ").replace(/\s+/g, " ").trim();
      if (!rest || rest.length < 8) return false;
      seen[n] = 1;
      return true;
    });
  }
  function buyMeta(p) {
    if (state(p).st === "sold") return "";
    var t = T(), pref = waPref() || "unsure";
    return '<div class="pdp-buy-meta"><p class="pdp-pickup">' + esc(t.buyMeta.pickup) + "</p>" +
      '<fieldset class="pdp-pref"><legend>' + esc(t.buyMeta.prefLabel) + "</legend>" +
      '<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="pickup"' + (pref === "pickup" ? " checked" : "") + "> " + esc(t.buyMeta.prefPickup) + "</label>" +
      '<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="delivery"' + (pref === "delivery" ? " checked" : "") + "> " + esc(t.buyMeta.prefDelivery) + "</label>" +
      '<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="unsure"' + (pref === "unsure" ? " checked" : "") + "> " + esc(t.buyMeta.prefUnsure) + "</label>" +
      "</fieldset></div>";
  }
  function sig(list) {
    return hash(list.map(function (p) { var s = state(p); var sold = s.st === "sold"; var unpriced = inquire(p) && !hasPublicPrice(p); return [p.slug, s.st, isNew(p) ? 1 : 0, sold ? 0 : (unpriced ? "inquire" : (p.price || 0)), p.retailPrice && !sold ? p.retailPrice : "", L(p.name), cardNote(p), gradeLabel(p), cardStatus(p), photo(p)].join(":"); }).join("|"));
  }
  function grid(el, list, eager) {
    if (!el) return;
    var s = sig(list);
    if (el.getAttribute("data-sig") === s) return;
    el.innerHTML = list.map(function (p, i) { return card(p, eager && i < 4); }).join("");
    el.setAttribute("data-sig", s);
  }
  function setHTML(el, h) { if (el && el.innerHTML !== h) el.innerHTML = h; }
  function listedDate(p) {
    var drop = p.dropDate || "", neu = p.newFrom || "";
    return drop > neu ? drop : neu;
  }
  function byNewest(a, b) { return (b.dropDate || "").localeCompare(a.dropDate || "") || (b.featured ? 1 : 0) - (a.featured ? 1 : 0); }
  function byListed(a, b) { return listedDate(b).localeCompare(listedDate(a)) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0); }
  function soldLast(a, b) { return (state(a).st === "sold" ? 1 : 0) - (state(b).st === "sold" ? 1 : 0) || byNewest(a, b); }
  function soldLastListed(a, b) { return (state(a).st === "sold" ? 1 : 0) - (state(b).st === "sold" ? 1 : 0) || byListed(a, b); }
  function pinDrop(list) {
    var pin = (DATA && DATA.homepageDrop) || [], by = {}, seen = {}, head = [];
    list.forEach(function (p) { by[p.slug] = p; });
    pin.forEach(function (slug) { if (by[slug]) { head.push(by[slug]); seen[slug] = 1; } });
    return head.concat(list.filter(function (p) { return !seen[p.slug]; }));
  }

  /* ---------------- data ---------------- */
  function load() {
    return Promise.all([
      fetch("/data/products.json", { cache: "no-cache" }).then(function (r) { return r.json(); }),
      fetch("/assets/img-variants.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : {}; }, function () { return {}; })
    ]).then(function (pair) {
      var d = pair[0];
      IMG = pair[1] || {};
      DATA = d;
      ALL = (d.products || []).filter(function (p) { return p.published !== false && p.slug; });
      PRODUCTS = ALL.filter(function (p) { return p.dropAt ? Date.now() >= Date.parse(p.dropAt) : (!p.dropDate || p.dropDate <= TODAY); }); // dropAt (ISO time with offset) hides a piece until that moment; otherwise future drop dates stay hidden until the day (HKT)
    });
  }
  function rerender() { renderers.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }

  /* ---------------- home ---------------- */
  function renderHome() {
    var active = PRODUCTS.filter(function (p) { return state(p).st !== "sold"; });
    // homepageDrop pins This week's drop (order kept). Otherwise the grid is whatever is still New this week.
    var bySlug = {};
    active.forEach(function (p) { bySlug[p.slug] = p; });
    var pinned = ((DATA && DATA.homepageDrop) || []).map(function (s) { return bySlug[s]; }).filter(Boolean);
    var drop = pinned.length ? pinned : active.filter(function (p) { return isNew(p); }).sort(function (a, b) { return (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || byNewest(a, b); });
    var dh = $("#drop-h"), dtx = T().dropH[drop.length ? "neu" : "latest"]; if (dh && dh.textContent !== dtx) dh.textContent = dtx;
    if (!drop.length) drop = active.slice().sort(byNewest);
    grid($("#drop-grid"), drop.slice(0, 24), true);
    // #drop-date is fixed text ("A new drop every week"), pre-rendered per language: nothing to update here

    $$("[data-cat-count]").forEach(function (el) {
      var k = el.getAttribute("data-cat-count"), n = active.filter(function (p) { return p.category === k; }).length;
      // Storage shows from the first listed piece. Other categories wait for MIN_CATEGORY_PIECES. Sofas at 0 stay hidden.
      // The count itself stays off the public tile (no stock quantity).
      var tile = el.classList.contains("cat") ? el : el.closest(".cat");
      var on = n >= (k === "storage" ? 1 : MIN_CAT); if (tile && tile.hidden === on) tile.hidden = !on;
    });
    var cs = $("#cat-section"); if (cs) { var anyCat = $$("[data-cat-count]").some(function (el) { return !el.closest(".cat").hidden; }); if (cs.hidden === anyCat) cs.hidden = !anyCat; }
    var sg = $("#size-section"), sp = active.filter(function (p) { return sizeRow(p); })[0];   // show the homepage guide once the lamps are live
    if (sg) {
      // #size-guide is authored on the homepage. sizeRow() is the PDP size block and would replace this row.
      if (sg.hidden === !!sp) sg.hidden = !sp;
    }

    var brands = {};
    PRODUCTS.forEach(function (p) { if (state(p).st === "sold" || !p.brand) return; var k = p.brand; if (!brands[k]) brands[k] = { brand: k, designers: [], n: 0 }; brands[k].n++; if (p.designer && brands[k].designers.indexOf(p.designer) < 0) brands[k].designers.push(p.designer); });
    // Locked strip order. Counts still come from listed (not sold) pieces. Ring-a-Date sits next to Heller.
    var BRAND_ORDER = ["&Tradition", "AKARI", "NouNou", "DULTON", "Heller", "Ring-a-Date", "Herman Miller", "HAY", "Yoshitomo Nara", "ferm LIVING", "Miyoshi", "Vitra Design Museum"];
    setHTML($("#brand-row"), Object.keys(brands).sort(function (a, b) {
      var ia = BRAND_ORDER.indexOf(a), ib = BRAND_ORDER.indexOf(b);
      if (ia < 0) ia = BRAND_ORDER.length;
      if (ib < 0) ib = BRAND_ORDER.length;
      return ia - ib || a.localeCompare(b);
    }).map(function (k) {
      return '<a class="brand-line" href="' + brandUrl(k) + '"><strong>' + esc(brandLabel(k)) + "</strong></a>";
    }).join(""));

    var sold = PRODUCTS.filter(function (p) { return state(p).st === "sold"; }).sort(byNewest);
    var ss = $("#sold-section"); if (ss) { ss.hidden = !sold.length; grid($("#sold-grid"), sold.slice(0, 4)); }

    var feat = PRODUCTS.filter(function (p) { return p.featured && state(p).st !== "sold"; });
    var a = feat[0] || active[0], b = feat.filter(function (p) { return p.brand !== (a && a.brand); })[0] || feat[1] || active[1];
    [["#shot-a", a], ["#shot-b", b]].forEach(function (x) {
      var el = $(x[0]), p = x[1]; if (!el || !p) return;
      var link = $("a", el), img = $("img", el);
      var hp = heroPhoto(p), hi = (p.photos || []).indexOf(hp);
      if (link && img && link.getAttribute("href") === url(p) && img.getAttribute("src") === hp) return;   // pre-rendered and still right
      el.innerHTML = '<a href="' + url(p) + '">' + picture(hp, "(min-width: 900px) 30vw, 62vw", ' alt="' + esc(altN(p, hi > 0 ? hi : 0)) + '" width="800" height="1000" loading="eager" fetchpriority="high"') + "</a>";
    });
    var tag = $("#hero-tag");
    if (tag && a) { if (tag.getAttribute("href") !== url(a)) tag.setAttribute("href", url(a)); setHTML(tag, '<span class="dot"></span>' + (isNew(a) ? esc(T().badge.neu) + " · " : "") + esc(L(a.name))); }

    var ig = $("#ig-grid");
    if (ig) {
      var pics = PRODUCTS.slice().sort(byNewest).slice(0, 6);
      setHTML(ig, pics.map(function (p) { return '<a href="https://www.instagram.com/' + C.INSTAGRAM + '/" target="_blank" rel="noopener" aria-label="Instagram @' + C.INSTAGRAM + ": " + esc(L(p.name)) + '">' + picture(photo(p), "(min-width: 800px) 16vw, 33vw", fitAttr(p) + ' alt="" loading="lazy"' + photoBox(p)) + "</a>"; }).join(""));
    }
  }

  /* ---------------- shop ---------------- */
  var PRICE = { u500: [0, 499.99], "500-1500": [500, 1500], "1500-5000": [1500.01, 5000], o5000: [5000.01, 1e12] };
  function readFilters() {
    var q = new URLSearchParams(location.search);
    return { category: q.get("category") || "", brand: q.get("brand") || "", status: q.get("status") || "active", price: q.get("price") || "any", sort: q.get("sort") || "newest", sold: q.get("sold") === "1" };
  }
  function writeFilters(f) {
    var q = new URLSearchParams(location.search);
    [["category", ""], ["brand", ""], ["status", "active"], ["price", "any"], ["sort", "newest"]].forEach(function (d) { if (f[d[0]] && f[d[0]] !== d[1]) q.set(d[0], f[d[0]]); else q.delete(d[0]); });
    if (f.sold) q.set("sold", "1"); else q.delete("sold");
    var s = q.toString(); history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
  }
  function applyFilters(list, f) {
    return list.filter(function (p) {
      var st = state(p).st;
      if (f.category && p.category !== f.category) return false;
      if (f.brand && p.brand !== f.brand && p.designer !== f.brand) return false;
      if (f.status === "active" && st === "sold" && !f.sold) return false;
      if (f.status !== "active" && f.status !== "all" && st !== f.status && !(f.status === "pre-order" && preorderOpen(p))) return false;
      if (PRICE[f.price]) { var pr = (inquire(p) && !hasPublicPrice(p)) || p.price == null ? null : +p.price; if (pr == null || pr < PRICE[f.price][0] || pr > PRICE[f.price][1]) return false; }
      return true;
    }).sort(function (a, b) {
      if (f.sort === "price-asc" || f.sort === "price-desc") {
        var ap = (inquire(a) && !hasPublicPrice(a)) || a.price == null ? null : +a.price;
        var bp = (inquire(b) && !hasPublicPrice(b)) || b.price == null ? null : +b.price;
        if (ap == null && bp == null) return 0;
        if (ap == null) return 1;
        if (bp == null) return -1;
        return f.sort === "price-asc" ? ap - bp : bp - ap;
      }
      if (f.sort === "brand") return ((a.brand || "") + L(a.name)).localeCompare((b.brand || "") + L(b.name));
      return soldLastListed(a, b);
    });
  }
  function options(sel, pairs, value) {
    var have = Array.prototype.map.call(sel.options, function (o) { return o.value + "\u0001" + o.text; }).join("\u0002");
    if (have !== pairs.map(function (p) { return p[0] + "\u0001" + p[1]; }).join("\u0002"))
      sel.innerHTML = pairs.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (p[0] === value ? " selected" : "") + ">" + esc(p[1]) + "</option>"; }).join("");
    if (sel.value !== value) sel.value = value;
  }
  function renderShop() {
    var f = readFilters(), t = T();
    var cats = ["lighting", "seating", "sofas", "storage", "tables", "decor"];
    var counts = {}; PRODUCTS.forEach(function (p) { if (state(p).st !== "sold") counts[p.category] = (counts[p.category] || 0) + 1; });
    setHTML($("#cat-chips"), [["", t.all]].concat(cats.filter(function (c) { return (counts[c] || 0) >= MIN_CAT || c === f.category; }).map(function (c) { return [c, t.cat[c]]; })).map(function (c) {
      return '<button type="button" class="chip-btn" data-cat="' + c[0] + '" aria-pressed="' + (f.category === c[0]) + '">' + esc(c[1]) + "</button>";
    }).join(""));
    var names = {}; PRODUCTS.forEach(function (p) { if (p.brand) names[p.brand] = 1; if (p.designer) names[p.designer] = 1; });
    options($("#f-brand"), [["", t.all]].concat(Object.keys(names).sort().map(function (n) { return [n, (DATA.brands && DATA.brands[n]) ? brandLabel(n) : n]; })), f.brand);
    options($("#f-status"), ["active", "available", "pre-order", "on-hold", "sold", "all"].map(function (k) { return [k, t.status[k]]; }), f.status);
    var soldToggle = $("#show-sold");
    if (soldToggle) {
      soldToggle.checked = !!f.sold || f.status === "sold" || f.status === "all";
      var lab = soldToggle.parentNode && soldToggle.parentNode.querySelector("[data-sold-label]");
      if (lab) lab.textContent = soldToggle.checked ? t.hideSold : t.showSold;
    }
    options($("#f-price"), ["any", "u500", "500-1500", "1500-5000", "o5000"].map(function (k) { return [k, t.price[k]]; }), f.price);
    options($("#f-sort"), ["newest", "price-asc", "price-desc", "brand"].map(function (k) { return [k, t.sort[k]]; }), f.sort);
    var list = applyFilters(PRODUCTS, f);
    // Default shop view leads with the pinned New this week rail, then everything else.
    // Shop Newest follows the latest listing date. Do not pin the older homepage drop ahead of newer listings.
    var rc = $("#result-count"); if (rc && rc.textContent) rc.textContent = "";
    var dirty = f.category || f.brand || f.status !== "active" || f.price !== "any" || f.sold;
    $("#reset").hidden = !dirty;
    var g = $("#shop-grid");
    if (list.length) grid(g, list, true);
    else { g.innerHTML = '<div class="empty"><h3>' + esc(t.noResults) + "</h3><p>" + esc(t.noResultsCta) + '</p><a class="btn btn-sm" href="' + wa(t.wa.msgGeneral) + '" target="_blank" rel="noopener">' + WA_ICON + esc(t.wa.general) + "</a></div>"; g.removeAttribute("data-sig"); }
    var h = $("#shop-title-cat"); if (h) h.textContent = f.category ? t.cat[f.category] : "";
  }
  function bindShop() {
    document.addEventListener("click", function (e) {
      var c = e.target.closest("[data-cat]"); if (c) { var f = readFilters(); f.category = c.getAttribute("data-cat"); writeFilters(f); renderShop(); }
      if (e.target.closest("#reset")) { writeFilters({ category: "", brand: "", status: "active", price: "any", sort: readFilters().sort, sold: false }); renderShop(); }
    });
    ["brand", "status", "price", "sort"].forEach(function (k) {
      $("#f-" + k).addEventListener("change", function (e) { var f = readFilters(); f[k] = e.target.value; if (k === "status") f.sold = e.target.value === "sold" || e.target.value === "all"; writeFilters(f); renderShop(); });
    });
    var soldToggle = $("#show-sold");
    if (soldToggle) soldToggle.addEventListener("change", function () {
      var f = readFilters(); f.sold = soldToggle.checked; if (!f.sold && (f.status === "sold" || f.status === "all")) f.status = "active"; writeFilters(f); renderShop();
    });
  }

  /* ---------------- sold archive ---------------- */
  function renderSold() {
    var sold = PRODUCTS.filter(function (p) { return state(p).st === "sold"; }).sort(byNewest);
    var g = $("#sold-grid"); if (!g) return;
    if (sold.length) return grid(g, sold);
    var s = sig(sold); if (g.getAttribute("data-sig") === s) return;
    g.innerHTML = '<div class="empty"><h3>' + esc(T().soldEmpty) + '</h3><p><a class="text-link" href="' + lp("/shop/") + '">' + esc(T().shopAll) + " →</a></p></div>";
    g.setAttribute("data-sig", s);
  }

  /* ---------------- brand & category pages ---------------- */
  function listShowSold() {
    var q = new URLSearchParams(location.search);
    return q.get("sold") === "1";
  }
  function renderList() {
    var g = $("#list-grid"); if (!g) return;
    var b = g.getAttribute("data-filter-brand"), c = g.getAttribute("data-filter-category"), d = g.getAttribute("data-filter-designer");
    var showSold = listShowSold();
    var soldToggle = $("#show-sold");
    if (soldToggle) {
      soldToggle.checked = showSold;
      var lab = soldToggle.parentNode && soldToggle.parentNode.querySelector("[data-sold-label]");
      if (lab) lab.textContent = showSold ? T().hideSold : T().showSold;
    }
    grid(g, PRODUCTS.filter(function (p) {
      if (!(d ? p.designer === d : b ? p.brand === b : (p.category || "other") === c)) return false;
      return showSold || state(p).st !== "sold";
    }).sort(soldLast), true);
  }
  function bindList() {
    var soldToggle = $("#show-sold");
    if (!soldToggle) return;
    soldToggle.addEventListener("change", function () {
      var q = new URLSearchParams(location.search);
      if (soldToggle.checked) q.set("sold", "1"); else q.delete("sold");
      var s = q.toString(); history.replaceState(null, "", location.pathname + (s ? "?" + s : ""));
      renderList();
    });
  }

  /* ---------------- product ---------------- */
  function findProduct() {
    var q = new URLSearchParams(location.search), slug = document.body.getAttribute("data-slug") || q.get("slug");
    return ALL.filter(function (p) { return slug && p.slug === slug; })[0] ||
      ALL.filter(function (p) { return slug && (p.oldSlugs || []).indexOf(slug) >= 0; })[0];   // renamed items: old links still work
  }
  function dims(p) {
    var d = p.dimensions || {}, parts = [];
    if (d.dia) parts.push("Ø" + d.dia);
    if (d.w) parts.push("W " + d.w); if (d.d) parts.push("D " + d.d); if (d.h) parts.push("H " + d.h);
    return parts.length ? parts.join(" × ") + " " + (d.unit || "cm") : "";
  }
  function specDims(p) {   // a locked public size line, when the W × D × H form would drop inches or reorder it
    var d = p.dimensions || {};
    if (d.display) return L(d.display);
    return dims(p);
  }
  function policyText(p) {
    var t = T().policy, price = +p.price || 0;
    if (state(p).st === "sold") return t.sold;
    if (inquire(p)) return hasPublicPrice(p) ? t.inquireDep(money(Math.ceil(price * 0.3))) : t.inquire;
    var dep = money(Math.ceil(price * 0.3));
    if (state(p).st === "pre-order" || preorderOpen(p)) return p.stockNote ? t.preorderDepNoted(dep) : t.preorderDep(dep);
    return t.dep(dep);
  }
  function addonItems(p) {
    return (p.addons || []).map(function (slug) {
      return PRODUCTS.filter(function (x) { return x.slug === slug; })[0];
    }).filter(function (x) { return x && state(x).st !== "sold"; });
  }
  function addonBlock(p) {
    var items = addonItems(p); if (!items.length) return "";
    var t = T();
    var title = L(p.addonTitle) || t.addonTitle;
    var note = p.addonNote ? L(p.addonNote) : t.addonNote;
    return '<section class="block" id="addons"><h2>' + esc(title) + "</h2>" + (note ? "<p>" + esc(note) + "</p>" : "") + '<ul class="ticks">' + items.map(function (x) {
      return '<li><a href="' + url(x) + '">' + esc(L(x.name)) + "</a></li>";
    }).join("") + "</ul></section>";
  }
  var AKARI_FAMILY = ["akari-40dl", "akari-45a", "akari-45d", "akari-1ad", "akari-1ag", "akari-1a", "akari-1n", "akari-55d", "akari-1at", "akari-1at-unused", "akari-30a", "akari-45d-sold", "akari-55d-sold", "akari-30a-sold", "akari-26a", "akari-22n", "akari-37d", "akari-50en"];
  function related(p) {
    if (AKARI_FAMILY.indexOf(p.slug) >= 0) {
      var mates = AKARI_FAMILY.filter(function (s) { return s !== p.slug; }).map(function (s) {
        return PRODUCTS.filter(function (x) { return x.slug === s; })[0];
      }).filter(Boolean);
      return { same: mates, more: mates.slice(0, 4) };
    }
    var extras = addonItems(p);
    if (extras.length) return { same: [], more: extras.slice(0, 4) };
    var same = PRODUCTS.filter(function (x) { return x.slug !== p.slug && state(x).st !== "sold" && ((p.brand && x.brand === p.brand) || (p.designer && x.designer === p.designer)); });
    var more = same.concat(PRODUCTS.filter(function (x) { return x.slug !== p.slug && same.indexOf(x) < 0 && state(x).st !== "sold"; })).slice(0, 4);
    return { same: same, more: more };
  }
  function productMarkup(p) {   // same markup as product_markup() in scripts/build-pages.py
    var t = T(), s = state(p), cta = waFor(p), name = L(p.name);
    var grade = (p.condition || {}).grade; if (grade === "open-box") grade = "brand-new";   // old grade merged into Brand new
    var G = t.grades, gkeys = Object.keys(G), gi = gkeys.indexOf(grade);
    var stockKey = s.st === "sold" ? "sold" : inquire(p) ? "inquire" : preorderOpen(p) ? "onHoldPreorder" : s.st === "on-hold" ? "onHold" : s.st === "pre-order" ? "preorder" : "available";
    var stockLine = L(p.stockNote) || t.stock[stockKey];
    var specs = [
      [t.labels.designer, p.designer], [t.labels.brand, p.brand ? brandLabel(p.brand) : "", p.brand && DATA.brands && DATA.brands[p.brand] ? brandUrl(p.brand) : ""], [t.labels.model, p.model], [t.labels.year, L(p.year)],
      [t.labels.colour, L(p.colour)], [t.labels.material, L(p.material)], [t.labels.origin, L(p.origin)], [t.labels.dims, specDims(p)],
      [t.labels.weight, p.dimensions && p.dimensions.weightKg ? "≈ " + p.dimensions.weightKg + " kg" : ""],
      [t.labels.sku, waSku(p)]
    ].filter(function (r) { return r[1]; });
    var photos = (p.photos && p.photos.length ? p.photos : [photo(p)]);
    var story = DATA.stories && DATA.stories[p.storyKey || ""];
    var notes = L((p.condition || {}).notes);
    var details = uniqueDetails(p);
    var cat = p.category || "other", sep = '<span aria-hidden="true">/</span>', rel = related(p);
    return '<nav class="crumbs" aria-label="' + esc(t.crumbs) + '"><a href="' + lp("/") + '">' + esc(t.home) + "</a>" + sep +
      '<a href="' + lp("/shop/") + '">' + esc(t.shop) + "</a>" + sep + '<a href="' + lp("/category/" + cat + "/") + '">' + esc(t.cat[cat] || "") + "</a>" + sep +
      '<span aria-current="page">' + esc(name) + "</span></nav>" +
      '<div class="pdp">' +
        '<div class="pdp-gallery">' + gallery(p, photos) +
          (photos.some(isPlaceholder) ? '<p class="photo-note">' + esc(t.photoNote) + "</p>" : "") +
        "</div>" +
        '<div class="pdp-info">' +
          (kicker(p) ? '<p class="eyebrow">' + esc(kicker(p)) + "</p>" : "") + dealerNote(p) + badges(p) +
          "<h1>" + esc(name) + "</h1>" +
          colourNav(p) +
          '<div class="pdp-price">' + priceHtml(p) + gradeChip(p) + "</div>" +
          '<p class="pdp-stock">' + esc(stockLine) + "</p>" +
          '<p class="pdp-lede">' + esc(L(p.description)) + "</p>" +
          notices(p.notices) +
          '<div class="cta-row" id="main-cta"><a class="btn" href="' + cta.href + '" target="_blank" rel="noopener">' + WA_ICON + esc(cta.label) + '</a><button type="button" class="btn btn-ghost share-btn" id="share" aria-label="' + esc(t.share) + '">' + SHARE_ICON + "</button></div>" +
          buyMeta(p) + finalNote(p) + pdpTrust(p) +
          '<p class="fine">' + esc(t.policy.pay) + "</p>" +
          (state(p).st === "sold" && gi < 0 ? "" :   // an ungraded sold piece has no condition block (same as build-pages.py)
          '<section class="block"><h2>' + esc(t.labels.condition) + '</h2><div class="grade-row"><span>' + esc(gi >= 0 ? gradeLabel(p) : t.gradeTbc) + '</span><span class="tip"><button type="button" class="tip-btn" aria-expanded="false" aria-controls="grade-pop" aria-label="' + esc(t.gradeHelp) + '">?</button>' +
            '<span class="tip-pop" id="grade-pop" role="tooltip" hidden><strong>' + esc(t.scaleTitle) + "</strong><ol>" + gkeys.map(function (k, i) { return '<li class="' + (i === gi ? "on" : "") + '"><b>' + esc(G[k][0]) + "</b>: " + esc(G[k][1]) + "</li>"; }).join("") + "</ol></span></span></div>" +
            '<ol class="scale" aria-hidden="true">' + gkeys.map(function (k, i) { return '<li class="' + (i === gi ? "on" : "") + '"></li>'; }).join("") + '</ol><div class="scale-labels" aria-hidden="true"><span>' + esc(G[gkeys[0]][0]) + "</span><span>" + esc(G[gkeys[gkeys.length - 1]][0]) + "</span></div>" +
            '<p class="fine" style="margin-top:10px">' + esc(gi >= 0 ? (notes || (openBox(p) ? t.openBox[1] : G[grade][1])) : t.gradeTbcNote) + "</p>" + condNotes(p) + "</section>") +
          '<section class="block"><h2>' + esc(t.labels.specs) + '</h2><dl class="specs">' + specs.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + (r[2] ? '<a href="' + r[2] + '">' + esc(r[1]) + "</a>" : esc(r[1])) + "</dd>"; }).join("") + "</dl></section>" +
          (details.length ? '<section class="block"><h2>' + esc(t.labels.details) + '</h2><ul class="ticks">' + details.map(function (d) { return "<li>" + esc(d) + "</li>"; }).join("") + "</ul></section>" : "") +
          addonBlock(p) +
          (sizeRow(p, p) ? '<section class="block size-block"><h2>' + esc(p.brand === "AKARI" ? (lang === "zh" ? "選哪個 AKARI 尺寸？" : "Which AKARI size?") : t.sizeTitle(p.brand || "")) + "</h2>" + sizeRow(p, p) + '<p class="fine">' + esc(t.sizeNote) + "</p></section>" : "") +
          '<section class="block"><h2>' + esc(t.labels.fulfilment) + "</h2><p>" + esc(inquire(p) ? t.fulfil.inquire : (s.st === "pre-order" || preorderOpen(p) ? (p.stockNote && t.fulfil.preorderNoted ? t.fulfil.preorderNoted : t.fulfil.preorder) : (t.fulfil[p.fulfilment] || t.fulfil.both))) + ' <a href="' + lp("/delivery/") + '">' + esc(t.fulfilMore) + '</a></p><p class="install-note">' + esc(t.install) + "</p></section>" +
          '<section class="block"><h2>' + esc(t.labels.policy) + '</h2><p id="policy-text">' + esc(policyText(p)) + '</p><p><a class="text-link" href="' + lp("/how-to-buy/") + '">' + esc(t.policy.more) + " →</a></p></section>" +
        "</div>" +
      "</div>" +
      (story ? '<section class="section-tight"><div class="story"><div><p class="eyebrow">' + esc(t.labels.story) + "</p><h2>" + esc(L(story.title)) + "</h2></div><p>" + esc(L(story.body)) + "</p></div></section>" : "") +
      '<section class="section-tight" id="more"><div class="section-head"><h2>' + esc(rel.same.length >= 4 && p.brand ? t.more(brandLabel(p.brand)) : t.alsoLike) + '</h2><span>' + (p.brand && DATA.brands && DATA.brands[p.brand] ? '<a class="text-link" href="' + brandUrl(p.brand) + '">' + esc(t.more(brandLabel(p.brand))) + " →</a> · " : "") + '<a class="text-link" href="' + lp("/shop/") + '">' + esc(t.shopAll) + " →</a></span></div><div class=\"grid grid-4\">" + rel.more.map(function (x) { return card(x); }).join("") + "</div></section>" +
      discoverLinks(p) +
      '<div class="sticky-cta" id="sticky-cta"><div class="p">' + (s.st === "sold" ? esc(t.badge.sold) : (inquire(p) && !hasPublicPrice(p) ? esc(t.inquire) : money(p.price))) + "<small>" + esc(name) + '</small></div><a class="btn" href="' + cta.href + '" target="_blank" rel="noopener">' + WA_ICON + "WhatsApp</a></div>";
  }
  var LIVE_PARTS = [".pdp-info > .badges", "[data-colour-nav]", ".pdp-price", ".pdp-stock", "#main-cta", ".pdp-buy-meta", ".final-note", "#policy-text", "#more", "#sticky-cta"];
  function renderProduct() {
    var root = $("#product-root"); if (!root) return;
    var p = findProduct(), t = T();
    if (!p) {
      if (root.hasAttribute("data-static")) return;   // a pre-rendered page keeps its content
      root.innerHTML = '<div class="empty" style="margin:40px 0"><h3>' + esc(t.notFound) + '</h3><p><a class="text-link" href="' + lp("/shop/") + '">' + esc(t.shopAll) + " →</a></p></div>";
      return;
    }
    var markup = productMarkup(p);
    if (root.hasAttribute("data-static")) {
      // Pre-rendered page: only swap the parts that depend on live stock / price, and only if they changed.
      var fresh = document.createElement("div"); fresh.innerHTML = markup;
      LIVE_PARTS.forEach(function (sel) {
        var a = $(sel, root), b = $(sel, fresh);
        if (a && b && a.outerHTML !== b.outerHTML) a.parentNode.replaceChild(b, a);
        else if (!a && b) {
          var cta = $("#main-cta", root);
          if (sel === ".pdp-buy-meta" && cta) cta.insertAdjacentElement("afterend", b);
          else if (sel === ".final-note") {
            var meta = $(".pdp-buy-meta", root) || $("#main-cta", root);
            if (meta) meta.insertAdjacentElement("afterend", b);
          }
        } else if (a && !b) a.remove();
      });
      pinBuyBlock(root);
      var detailsBlock = $$(".pdp-info .block", root).filter(function (sec) { var h = $("h2", sec); return h && (h.textContent === T().labels.details || h.textContent === "Good to know" || h.textContent === "小提示"); })[0];
      var freshDetails = $$(".pdp-info .block", fresh).filter(function (sec) { var h = $("h2", sec); return h && (h.textContent === T().labels.details || h.textContent === "Good to know" || h.textContent === "小提示"); })[0];
      if (detailsBlock && freshDetails && detailsBlock.outerHTML !== freshDetails.outerHTML) detailsBlock.parentNode.replaceChild(freshDetails, detailsBlock);
      else if (detailsBlock && !freshDetails) detailsBlock.remove();
    } else {
      root.innerHTML = markup;
      document.title = L(p.name) + " | " + C.BRAND;
    }
    document.body.classList.add("has-sticky");
    if (!window.__ttSticky) { window.__ttSticky = true; window.addEventListener("scroll", function () { var s = $("#sticky-cta"), m = $("#main-cta"); if (s && m) s.classList.toggle("show", m.getBoundingClientRect().bottom < 0); }, { passive: true }); }
    var sticky = $("#sticky-cta"), main = $("#main-cta");
    if (sticky && main) sticky.classList.toggle("show", main.getBoundingClientRect().bottom < 0);
  }
  function pinBuyBlock(root) {
    var cta = $("#main-cta", root); if (!cta) return;
    var meta = $(".pdp-buy-meta", root), note = $(".final-note", root);
    if (meta && meta.previousElementSibling !== cta) cta.insertAdjacentElement("afterend", meta);
    var anchor = meta || cta;
    if (note && note.previousElementSibling !== anchor) anchor.insertAdjacentElement("afterend", note);
  }
  function refreshWaLinks() {
    var p = findProduct(); if (!p) return;
    var cta = waFor(p);
    $$("#main-cta a.btn, #sticky-cta a.btn").forEach(function (a) { a.href = cta.href; });
  }
  function gallerySync(i) {   // highlight thumbnail i and update the "2 / 3" counter
    $$("[data-slide]").forEach(function (b) { b.setAttribute("aria-current", String(Number(b.getAttribute("data-slide")) === i)); });
    var c = $(".gallery-count"); if (c) c.textContent = (i + 1) + " / " + $$("[data-slide]").length;
  }
  function bindProduct() {
    var galleryTimer;
    document.addEventListener("scroll", function (e) {   // swipe on the photo track (scroll events don't bubble, so listen in the capture phase)
      var track = e.target; if (!track || track.id !== "gallery") return;
      clearTimeout(galleryTimer);
      galleryTimer = setTimeout(function () { gallerySync(Math.round(track.scrollLeft / Math.max(1, track.clientWidth))); }, 60);
    }, true);

    document.addEventListener("click", function (e) {
      var th = e.target.closest("[data-slide]"), track = $("#gallery");
      if (th && track) {
        var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
        track.scrollTo({ left: Number(th.getAttribute("data-slide")) * track.clientWidth, behavior: still ? "auto" : "smooth" });
        gallerySync(Number(th.getAttribute("data-slide")));
      }
      var tip = e.target.closest(".tip-btn"), pop = $("#grade-pop");
      if (tip && pop) { var open = pop.hidden; pop.hidden = !open; tip.setAttribute("aria-expanded", open); }
      else if (pop && !e.target.closest(".tip-pop")) { pop.hidden = true; var b = $(".tip-btn"); if (b) b.setAttribute("aria-expanded", "false"); }
      if (e.target.closest("#share")) {
        var p = findProduct(), link = p ? pageUrl(p) : location.href;
        if (navigator.share) navigator.share({ title: document.title, url: link }).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(link).then(function () { toast(T().copied); }, function () { prompt("", link); });
        else prompt("", link);
      }
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { var pop = $("#grade-pop"); if (pop) pop.hidden = true; } });
    document.addEventListener("change", function (e) {
      if (e.target && e.target.matches && e.target.matches("[data-fulfil-pref]")) {
        refreshWaLinks();
        pinBuyBlock($("#product-root"));
      }
    });
  }
  function toast(msg) { var el = document.createElement("div"); el.className = "toast"; el.setAttribute("role", "status"); el.textContent = msg; document.body.appendChild(el); setTimeout(function () { el.remove(); }, 1800); }

  /* ---------------- chrome ---------------- */
  function chrome() {
    // Language switch: a plain link to the other language's page. Remember the choice and keep filters / #anchors.
    $$("[data-lang-toggle]").forEach(function (a) {
      if (page === "404" || location.search || location.hash || !a.getAttribute("href") || a.getAttribute("href") === "{{alt_url}}") a.setAttribute("href", altUrl());
      a.addEventListener("click", function () {
        try { localStorage.setItem("tt-lang", lang === "zh" ? "en" : "zh"); } catch (e) {}
        a.setAttribute("href", altUrl());   // shop filters may have changed since the page loaded
      });
    });
    var mb = $(".menu-btn"), mn = $("#mobile-nav");
    if (mb && mn) mb.addEventListener("click", function () { var o = mn.hidden; mn.hidden = !o; mb.setAttribute("aria-expanded", o); });
    var here = location.pathname.replace(/index\.html$/, "").replace(ZH, "/");
    $$(".nav a, .mobile-nav a, .side-nav a").forEach(function (a) {
      var p = new URL(a.getAttribute("href"), location.origin).pathname.replace(ZH, "/");
      if (p !== "/" && (here === p || (p === "/shop/" && /^\/(item|brand|category)\//.test(here)))) a.setAttribute("aria-current", "page");
    });
    var hd = $(".site-header"); if (hd) { var on = function () { hd.classList.toggle("scrolled", window.scrollY > 8); }; window.addEventListener("scroll", on, { passive: true }); on(); }
    var y = $("#year"); if (y) y.textContent = new Date().getFullYear();
    if (page === "404") {   // the one bilingual page: GitHub Pages serves it for every missing address
      if (lang === "zh") { var tz = $('meta[name="tt:title-zh"]'); if (tz) document.title = tz.content; }
      $$('a[href^="/"]').forEach(function (a) { if (!a.hasAttribute("data-lang-toggle")) a.setAttribute("href", withLang(a.getAttribute("href"))); });
    }
    waStatic();
  }

  window.TT_AKARI_SIZE_ROW = {"en":"<div class=\"sg-row\"><a class=\"sg-item\" href=\"/brand/isamu-noguchi-akari/\"><span class=\"sg-shade sg-table\" style=\"width:46.2%\" aria-hidden=\"true\"><svg viewBox=\"0 0 254 432\" focusable=\"false\"><defs><radialGradient id=\"sg-paper-table\" cx=\"40%\" cy=\"34%\" r=\"72%\"><stop offset=\"0\" stop-color=\"#fffaf0\"/><stop offset=\".4\" stop-color=\"#fffaf0\"/><stop offset=\".74\" stop-color=\"#f4e6c8\"/><stop offset=\"1\" stop-color=\"#e8d3a8\"/></radialGradient><clipPath id=\"sg-clip-table\"><path d=\"M 127.0 36.0 L 129.7 36.2 L 132.4 36.8 L 135.1 37.6 L 137.8 38.7 L 140.5 39.8 L 143.2 41.0 L 145.9 42.2 L 148.7 43.5 L 151.4 44.9 L 154.1 46.4 L 156.8 48.1 L 159.5 49.9 L 162.2 51.8 L 164.8 53.9 L 167.5 56.0 L 170.1 58.4 L 172.9 60.9 L 175.7 63.8 L 178.7 67.0 L 181.7 70.4 L 184.9 74.1 L 188.0 77.9 L 191.2 81.9 L 194.3 86.0 L 197.4 90.3 L 200.6 94.7 L 203.7 99.2 L 206.8 104.0 L 209.9 108.8 L 212.8 113.8 L 215.7 119.1 L 218.6 124.5 L 221.4 130.2 L 224.1 135.9 L 226.7 141.6 L 229.1 147.2 L 231.4 152.8 L 233.6 158.3 L 235.8 163.9 L 237.7 169.4 L 239.3 175.0 L 240.7 180.6 L 241.7 186.1 L 242.4 191.7 L 242.9 197.2 L 243.1 202.8 L 243.1 208.4 L 243.0 213.9 L 242.7 219.5 L 242.3 225.2 L 241.7 230.9 L 240.9 236.6 L 239.8 242.0 L 238.4 247.3 L 236.8 252.3 L 235.0 257.2 L 233.0 261.9 L 230.6 266.4 L 227.8 270.8 L 224.4 275.1 L 220.4 279.2 L 215.8 283.3 L 210.8 287.2 L 205.5 290.8 L 199.9 294.2 L 194.3 297.3 L 188.4 300.1 L 182.2 302.5 L 175.7 304.7 L 169.3 306.6 L 163.0 308.3 L 157.2 309.8 L 151.7 311.1 L 146.6 312.1 L 141.6 313.0 L 136.8 313.5 L 131.9 313.9 L 127.0 314.0 L 122.1 313.9 L 117.2 313.5 L 112.4 313.0 L 107.4 312.1 L 102.3 311.1 L 96.8 309.8 L 91.0 308.3 L 84.7 306.6 L 78.3 304.7 L 71.8 302.5 L 65.6 300.1 L 59.7 297.3 L 54.1 294.2 L 48.5 290.8 L 43.2 287.2 L 38.2 283.3 L 33.6 279.2 L 29.6 275.1 L 26.2 270.8 L 23.4 266.4 L 21.0 261.9 L 19.0 257.2 L 17.2 252.3 L 15.6 247.3 L 14.2 242.0 L 13.1 236.6 L 12.3 230.9 L 11.7 225.2 L 11.3 219.5 L 11.0 213.9 L 10.9 208.4 L 10.9 202.8 L 11.1 197.2 L 11.6 191.7 L 12.3 186.1 L 13.3 180.6 L 14.7 175.0 L 16.3 169.4 L 18.3 163.9 L 20.4 158.3 L 22.6 152.8 L 24.9 147.2 L 27.3 141.6 L 29.9 135.9 L 32.6 130.2 L 35.4 124.5 L 38.3 119.1 L 41.2 113.8 L 44.1 108.8 L 47.2 104.0 L 50.3 99.2 L 53.4 94.7 L 56.6 90.3 L 59.7 86.0 L 62.8 81.9 L 66.0 77.9 L 69.1 74.1 L 72.3 70.4 L 75.3 67.0 L 78.3 63.8 L 81.1 60.9 L 83.9 58.4 L 86.5 56.0 L 89.2 53.9 L 91.8 51.8 L 94.5 49.9 L 97.2 48.1 L 99.9 46.4 L 102.6 44.9 L 105.3 43.5 L 108.1 42.2 L 110.8 41.0 L 113.5 39.8 L 116.2 38.7 L 118.9 37.6 L 121.6 36.8 L 124.3 36.2 Z\"/></clipPath></defs><path d=\"M 127.0 36.0 L 129.7 36.2 L 132.4 36.8 L 135.1 37.6 L 137.8 38.7 L 140.5 39.8 L 143.2 41.0 L 145.9 42.2 L 148.7 43.5 L 151.4 44.9 L 154.1 46.4 L 156.8 48.1 L 159.5 49.9 L 162.2 51.8 L 164.8 53.9 L 167.5 56.0 L 170.1 58.4 L 172.9 60.9 L 175.7 63.8 L 178.7 67.0 L 181.7 70.4 L 184.9 74.1 L 188.0 77.9 L 191.2 81.9 L 194.3 86.0 L 197.4 90.3 L 200.6 94.7 L 203.7 99.2 L 206.8 104.0 L 209.9 108.8 L 212.8 113.8 L 215.7 119.1 L 218.6 124.5 L 221.4 130.2 L 224.1 135.9 L 226.7 141.6 L 229.1 147.2 L 231.4 152.8 L 233.6 158.3 L 235.8 163.9 L 237.7 169.4 L 239.3 175.0 L 240.7 180.6 L 241.7 186.1 L 242.4 191.7 L 242.9 197.2 L 243.1 202.8 L 243.1 208.4 L 243.0 213.9 L 242.7 219.5 L 242.3 225.2 L 241.7 230.9 L 240.9 236.6 L 239.8 242.0 L 238.4 247.3 L 236.8 252.3 L 235.0 257.2 L 233.0 261.9 L 230.6 266.4 L 227.8 270.8 L 224.4 275.1 L 220.4 279.2 L 215.8 283.3 L 210.8 287.2 L 205.5 290.8 L 199.9 294.2 L 194.3 297.3 L 188.4 300.1 L 182.2 302.5 L 175.7 304.7 L 169.3 306.6 L 163.0 308.3 L 157.2 309.8 L 151.7 311.1 L 146.6 312.1 L 141.6 313.0 L 136.8 313.5 L 131.9 313.9 L 127.0 314.0 L 122.1 313.9 L 117.2 313.5 L 112.4 313.0 L 107.4 312.1 L 102.3 311.1 L 96.8 309.8 L 91.0 308.3 L 84.7 306.6 L 78.3 304.7 L 71.8 302.5 L 65.6 300.1 L 59.7 297.3 L 54.1 294.2 L 48.5 290.8 L 43.2 287.2 L 38.2 283.3 L 33.6 279.2 L 29.6 275.1 L 26.2 270.8 L 23.4 266.4 L 21.0 261.9 L 19.0 257.2 L 17.2 252.3 L 15.6 247.3 L 14.2 242.0 L 13.1 236.6 L 12.3 230.9 L 11.7 225.2 L 11.3 219.5 L 11.0 213.9 L 10.9 208.4 L 10.9 202.8 L 11.1 197.2 L 11.6 191.7 L 12.3 186.1 L 13.3 180.6 L 14.7 175.0 L 16.3 169.4 L 18.3 163.9 L 20.4 158.3 L 22.6 152.8 L 24.9 147.2 L 27.3 141.6 L 29.9 135.9 L 32.6 130.2 L 35.4 124.5 L 38.3 119.1 L 41.2 113.8 L 44.1 108.8 L 47.2 104.0 L 50.3 99.2 L 53.4 94.7 L 56.6 90.3 L 59.7 86.0 L 62.8 81.9 L 66.0 77.9 L 69.1 74.1 L 72.3 70.4 L 75.3 67.0 L 78.3 63.8 L 81.1 60.9 L 83.9 58.4 L 86.5 56.0 L 89.2 53.9 L 91.8 51.8 L 94.5 49.9 L 97.2 48.1 L 99.9 46.4 L 102.6 44.9 L 105.3 43.5 L 108.1 42.2 L 110.8 41.0 L 113.5 39.8 L 116.2 38.7 L 118.9 37.6 L 121.6 36.8 L 124.3 36.2 Z\" fill=\"url(#sg-paper-table)\" stroke=\"#4B2E21\" stroke-opacity=\".3\" stroke-width=\"2.2\"/><g clip-path=\"url(#sg-clip-table)\" fill=\"none\" stroke=\"#4B2E21\" stroke-opacity=\".18\" stroke-width=\"1.2\"><path d=\"M30 110Q127 104 224 110\"/><path d=\"M14 164Q127 156 240 164\"/><path d=\"M10 216Q127 206 244 216\"/><path d=\"M16 266Q127 258 238 266\"/></g><path d=\"M115 42C115 16 139 16 139 42\" fill=\"none\" stroke=\"#2A211C\" stroke-width=\"3.2\" stroke-linecap=\"round\"/><g fill=\"none\" stroke=\"#2A211C\" stroke-width=\"3.1\" stroke-linecap=\"round\"><path d=\"M127 306L50 422\"/><path d=\"M127 306L204 422\"/><path d=\"M127 302L127 422\"/></g><g fill=\"#2A211C\"><circle cx=\"50\" cy=\"424\" r=\"3.8\"/><circle cx=\"204\" cy=\"424\" r=\"3.8\"/><circle cx=\"127\" cy=\"424\" r=\"3.8\"/></g></svg></span><strong>Table lamps</strong><span>25.4 × 43.2 cm</span></a><a class=\"sg-item\" href=\"/item/akari-30a/\"><span class=\"sg-shade\" style=\"width:54.5%\" aria-hidden=\"true\"></span><strong>30A</strong><span>Ø30 cm</span></a><a class=\"sg-item\" href=\"/item/akari-40dl/\"><span class=\"sg-shade sg-drum\" style=\"width:69.3%\" aria-hidden=\"true\"><svg viewBox=\"0 0 381 419\" focusable=\"false\"><defs><radialGradient id=\"sg-paper-drum\" cx=\"42%\" cy=\"38%\" r=\"68%\"><stop offset=\"0\" stop-color=\"#fffaf0\"/><stop offset=\".38\" stop-color=\"#fffaf0\"/><stop offset=\".72\" stop-color=\"#f4e6c8\"/><stop offset=\"1\" stop-color=\"#e8d3a8\"/></radialGradient><clipPath id=\"sg-clip-drum\"><ellipse cx=\"190.5\" cy=\"209.5\" rx=\"184\" ry=\"202.3\"/></clipPath></defs><ellipse cx=\"190.5\" cy=\"209.5\" rx=\"184\" ry=\"202.3\" fill=\"url(#sg-paper-drum)\" stroke=\"#4B2E21\" stroke-opacity=\".3\" stroke-width=\"2.4\"/><g clip-path=\"url(#sg-clip-drum)\" fill=\"none\" stroke=\"#4B2E21\" stroke-opacity=\".2\" stroke-width=\"1.3\"><path d=\"M29.1 112.4Q190.5 105.4 351.9 112.4\"/><path d=\"M11.9 160.9Q190.5 153.9 369.1 160.9\"/><path d=\"M6.5 209.5Q190.5 202.5 374.5 209.5\"/><path d=\"M11.9 258.1Q190.5 251.1 369.1 258.1\"/><path d=\"M29.1 306.6Q190.5 299.6 351.9 306.6\"/></g></svg></span><strong>40DL</strong><span>Ø38.1 × 41.9 cm</span></a><a class=\"sg-item\" href=\"/item/akari-45a/\"><span class=\"sg-shade\" style=\"width:81.8%\" aria-hidden=\"true\"></span><strong>45A</strong><span>Ø45 cm</span></a><a class=\"sg-item\" href=\"/item/akari-55d/\"><span class=\"sg-shade\" style=\"width:100%\" aria-hidden=\"true\"></span><strong>55D</strong><span>Ø55 cm</span></a></div>","zh":"<div class=\"sg-row\"><a class=\"sg-item\" href=\"/zh/brand/isamu-noguchi-akari/\"><span class=\"sg-shade sg-table\" style=\"width:46.2%\" aria-hidden=\"true\"><svg viewBox=\"0 0 254 432\" focusable=\"false\"><defs><radialGradient id=\"sg-paper-table\" cx=\"40%\" cy=\"34%\" r=\"72%\"><stop offset=\"0\" stop-color=\"#fffaf0\"/><stop offset=\".4\" stop-color=\"#fffaf0\"/><stop offset=\".74\" stop-color=\"#f4e6c8\"/><stop offset=\"1\" stop-color=\"#e8d3a8\"/></radialGradient><clipPath id=\"sg-clip-table\"><path d=\"M 127.0 36.0 L 129.7 36.2 L 132.4 36.8 L 135.1 37.6 L 137.8 38.7 L 140.5 39.8 L 143.2 41.0 L 145.9 42.2 L 148.7 43.5 L 151.4 44.9 L 154.1 46.4 L 156.8 48.1 L 159.5 49.9 L 162.2 51.8 L 164.8 53.9 L 167.5 56.0 L 170.1 58.4 L 172.9 60.9 L 175.7 63.8 L 178.7 67.0 L 181.7 70.4 L 184.9 74.1 L 188.0 77.9 L 191.2 81.9 L 194.3 86.0 L 197.4 90.3 L 200.6 94.7 L 203.7 99.2 L 206.8 104.0 L 209.9 108.8 L 212.8 113.8 L 215.7 119.1 L 218.6 124.5 L 221.4 130.2 L 224.1 135.9 L 226.7 141.6 L 229.1 147.2 L 231.4 152.8 L 233.6 158.3 L 235.8 163.9 L 237.7 169.4 L 239.3 175.0 L 240.7 180.6 L 241.7 186.1 L 242.4 191.7 L 242.9 197.2 L 243.1 202.8 L 243.1 208.4 L 243.0 213.9 L 242.7 219.5 L 242.3 225.2 L 241.7 230.9 L 240.9 236.6 L 239.8 242.0 L 238.4 247.3 L 236.8 252.3 L 235.0 257.2 L 233.0 261.9 L 230.6 266.4 L 227.8 270.8 L 224.4 275.1 L 220.4 279.2 L 215.8 283.3 L 210.8 287.2 L 205.5 290.8 L 199.9 294.2 L 194.3 297.3 L 188.4 300.1 L 182.2 302.5 L 175.7 304.7 L 169.3 306.6 L 163.0 308.3 L 157.2 309.8 L 151.7 311.1 L 146.6 312.1 L 141.6 313.0 L 136.8 313.5 L 131.9 313.9 L 127.0 314.0 L 122.1 313.9 L 117.2 313.5 L 112.4 313.0 L 107.4 312.1 L 102.3 311.1 L 96.8 309.8 L 91.0 308.3 L 84.7 306.6 L 78.3 304.7 L 71.8 302.5 L 65.6 300.1 L 59.7 297.3 L 54.1 294.2 L 48.5 290.8 L 43.2 287.2 L 38.2 283.3 L 33.6 279.2 L 29.6 275.1 L 26.2 270.8 L 23.4 266.4 L 21.0 261.9 L 19.0 257.2 L 17.2 252.3 L 15.6 247.3 L 14.2 242.0 L 13.1 236.6 L 12.3 230.9 L 11.7 225.2 L 11.3 219.5 L 11.0 213.9 L 10.9 208.4 L 10.9 202.8 L 11.1 197.2 L 11.6 191.7 L 12.3 186.1 L 13.3 180.6 L 14.7 175.0 L 16.3 169.4 L 18.3 163.9 L 20.4 158.3 L 22.6 152.8 L 24.9 147.2 L 27.3 141.6 L 29.9 135.9 L 32.6 130.2 L 35.4 124.5 L 38.3 119.1 L 41.2 113.8 L 44.1 108.8 L 47.2 104.0 L 50.3 99.2 L 53.4 94.7 L 56.6 90.3 L 59.7 86.0 L 62.8 81.9 L 66.0 77.9 L 69.1 74.1 L 72.3 70.4 L 75.3 67.0 L 78.3 63.8 L 81.1 60.9 L 83.9 58.4 L 86.5 56.0 L 89.2 53.9 L 91.8 51.8 L 94.5 49.9 L 97.2 48.1 L 99.9 46.4 L 102.6 44.9 L 105.3 43.5 L 108.1 42.2 L 110.8 41.0 L 113.5 39.8 L 116.2 38.7 L 118.9 37.6 L 121.6 36.8 L 124.3 36.2 Z\"/></clipPath></defs><path d=\"M 127.0 36.0 L 129.7 36.2 L 132.4 36.8 L 135.1 37.6 L 137.8 38.7 L 140.5 39.8 L 143.2 41.0 L 145.9 42.2 L 148.7 43.5 L 151.4 44.9 L 154.1 46.4 L 156.8 48.1 L 159.5 49.9 L 162.2 51.8 L 164.8 53.9 L 167.5 56.0 L 170.1 58.4 L 172.9 60.9 L 175.7 63.8 L 178.7 67.0 L 181.7 70.4 L 184.9 74.1 L 188.0 77.9 L 191.2 81.9 L 194.3 86.0 L 197.4 90.3 L 200.6 94.7 L 203.7 99.2 L 206.8 104.0 L 209.9 108.8 L 212.8 113.8 L 215.7 119.1 L 218.6 124.5 L 221.4 130.2 L 224.1 135.9 L 226.7 141.6 L 229.1 147.2 L 231.4 152.8 L 233.6 158.3 L 235.8 163.9 L 237.7 169.4 L 239.3 175.0 L 240.7 180.6 L 241.7 186.1 L 242.4 191.7 L 242.9 197.2 L 243.1 202.8 L 243.1 208.4 L 243.0 213.9 L 242.7 219.5 L 242.3 225.2 L 241.7 230.9 L 240.9 236.6 L 239.8 242.0 L 238.4 247.3 L 236.8 252.3 L 235.0 257.2 L 233.0 261.9 L 230.6 266.4 L 227.8 270.8 L 224.4 275.1 L 220.4 279.2 L 215.8 283.3 L 210.8 287.2 L 205.5 290.8 L 199.9 294.2 L 194.3 297.3 L 188.4 300.1 L 182.2 302.5 L 175.7 304.7 L 169.3 306.6 L 163.0 308.3 L 157.2 309.8 L 151.7 311.1 L 146.6 312.1 L 141.6 313.0 L 136.8 313.5 L 131.9 313.9 L 127.0 314.0 L 122.1 313.9 L 117.2 313.5 L 112.4 313.0 L 107.4 312.1 L 102.3 311.1 L 96.8 309.8 L 91.0 308.3 L 84.7 306.6 L 78.3 304.7 L 71.8 302.5 L 65.6 300.1 L 59.7 297.3 L 54.1 294.2 L 48.5 290.8 L 43.2 287.2 L 38.2 283.3 L 33.6 279.2 L 29.6 275.1 L 26.2 270.8 L 23.4 266.4 L 21.0 261.9 L 19.0 257.2 L 17.2 252.3 L 15.6 247.3 L 14.2 242.0 L 13.1 236.6 L 12.3 230.9 L 11.7 225.2 L 11.3 219.5 L 11.0 213.9 L 10.9 208.4 L 10.9 202.8 L 11.1 197.2 L 11.6 191.7 L 12.3 186.1 L 13.3 180.6 L 14.7 175.0 L 16.3 169.4 L 18.3 163.9 L 20.4 158.3 L 22.6 152.8 L 24.9 147.2 L 27.3 141.6 L 29.9 135.9 L 32.6 130.2 L 35.4 124.5 L 38.3 119.1 L 41.2 113.8 L 44.1 108.8 L 47.2 104.0 L 50.3 99.2 L 53.4 94.7 L 56.6 90.3 L 59.7 86.0 L 62.8 81.9 L 66.0 77.9 L 69.1 74.1 L 72.3 70.4 L 75.3 67.0 L 78.3 63.8 L 81.1 60.9 L 83.9 58.4 L 86.5 56.0 L 89.2 53.9 L 91.8 51.8 L 94.5 49.9 L 97.2 48.1 L 99.9 46.4 L 102.6 44.9 L 105.3 43.5 L 108.1 42.2 L 110.8 41.0 L 113.5 39.8 L 116.2 38.7 L 118.9 37.6 L 121.6 36.8 L 124.3 36.2 Z\" fill=\"url(#sg-paper-table)\" stroke=\"#4B2E21\" stroke-opacity=\".3\" stroke-width=\"2.2\"/><g clip-path=\"url(#sg-clip-table)\" fill=\"none\" stroke=\"#4B2E21\" stroke-opacity=\".18\" stroke-width=\"1.2\"><path d=\"M30 110Q127 104 224 110\"/><path d=\"M14 164Q127 156 240 164\"/><path d=\"M10 216Q127 206 244 216\"/><path d=\"M16 266Q127 258 238 266\"/></g><path d=\"M115 42C115 16 139 16 139 42\" fill=\"none\" stroke=\"#2A211C\" stroke-width=\"3.2\" stroke-linecap=\"round\"/><g fill=\"none\" stroke=\"#2A211C\" stroke-width=\"3.1\" stroke-linecap=\"round\"><path d=\"M127 306L50 422\"/><path d=\"M127 306L204 422\"/><path d=\"M127 302L127 422\"/></g><g fill=\"#2A211C\"><circle cx=\"50\" cy=\"424\" r=\"3.8\"/><circle cx=\"204\" cy=\"424\" r=\"3.8\"/><circle cx=\"127\" cy=\"424\" r=\"3.8\"/></g></svg></span><strong>檯燈</strong><span>25.4 × 43.2 cm</span></a><a class=\"sg-item\" href=\"/zh/item/akari-30a/\"><span class=\"sg-shade\" style=\"width:54.5%\" aria-hidden=\"true\"></span><strong>30A</strong><span>Ø30 cm</span></a><a class=\"sg-item\" href=\"/zh/item/akari-40dl/\"><span class=\"sg-shade sg-drum\" style=\"width:69.3%\" aria-hidden=\"true\"><svg viewBox=\"0 0 381 419\" focusable=\"false\"><defs><radialGradient id=\"sg-paper-drum\" cx=\"42%\" cy=\"38%\" r=\"68%\"><stop offset=\"0\" stop-color=\"#fffaf0\"/><stop offset=\".38\" stop-color=\"#fffaf0\"/><stop offset=\".72\" stop-color=\"#f4e6c8\"/><stop offset=\"1\" stop-color=\"#e8d3a8\"/></radialGradient><clipPath id=\"sg-clip-drum\"><ellipse cx=\"190.5\" cy=\"209.5\" rx=\"184\" ry=\"202.3\"/></clipPath></defs><ellipse cx=\"190.5\" cy=\"209.5\" rx=\"184\" ry=\"202.3\" fill=\"url(#sg-paper-drum)\" stroke=\"#4B2E21\" stroke-opacity=\".3\" stroke-width=\"2.4\"/><g clip-path=\"url(#sg-clip-drum)\" fill=\"none\" stroke=\"#4B2E21\" stroke-opacity=\".2\" stroke-width=\"1.3\"><path d=\"M29.1 112.4Q190.5 105.4 351.9 112.4\"/><path d=\"M11.9 160.9Q190.5 153.9 369.1 160.9\"/><path d=\"M6.5 209.5Q190.5 202.5 374.5 209.5\"/><path d=\"M11.9 258.1Q190.5 251.1 369.1 258.1\"/><path d=\"M29.1 306.6Q190.5 299.6 351.9 306.6\"/></g></svg></span><strong>40DL</strong><span>Ø38.1 × 41.9 cm</span></a><a class=\"sg-item\" href=\"/zh/item/akari-45a/\"><span class=\"sg-shade\" style=\"width:81.8%\" aria-hidden=\"true\"></span><strong>45A</strong><span>Ø45 cm</span></a><a class=\"sg-item\" href=\"/zh/item/akari-55d/\"><span class=\"sg-shade\" style=\"width:100%\" aria-hidden=\"true\"></span><strong>55D</strong><span>Ø55 cm</span></a></div>"};
  chrome();
  var needs = { home: renderHome, shop: renderShop, sold: renderSold, product: renderProduct, list: renderList };
  if (needs[page] || $("[data-cat-link]")) {
    if (page === "shop") bindShop();
    if (page === "list") bindList();
    if (page === "product") bindProduct();
    if (needs[page]) renderers.push(needs[page]);
    renderers.push(renderCatLinks);
    load().then(rerender).catch(function (e) { console.error("Could not load products", e); });
  }
  window.TT = { wa: wa, lang: lang, sig: sig, hash: hash, isNew: isNew };
})();
