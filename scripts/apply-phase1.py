#!/usr/bin/env python3
"""Patch pre-rendered shop, list, and product pages for Phase 1.

Cards and list membership are rewritten by scripts/build-lists.py.
This script adds the sold toggle, updates product-page conversion details,
and keeps English and Traditional Chinese pages in parity.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "data/products.json").read_text(encoding="utf-8"))
PRODUCTS = {p["slug"]: p for p in CATALOG["products"] if p.get("slug")}
SHOWN_GRADE = {}
SITE = "https://tacktackstudio.com"
WA = "85265070791"

GRADES = {
    "en": {
        "brand-new": "Brand new",
        "display": "Display",
        "excellent": "Excellent",
        "good": "Good",
        "fair": "Fair",
        "open": "Brand new · open box",
    },
    "zh": {
        "brand-new": "全新",
        "display": "展示品",
        "excellent": "極佳",
        "good": "良好",
        "fair": "一般",
        "open": "全新 · 已開盒",
    },
}
STATUS = {
    "en": {"available": "Available", "inquire": "Inquire now", "on-hold": "On hold", "pre-order": "Pre-order", "sold": "Sold"},
    "zh": {"available": "現貨", "inquire": "歡迎查詢", "on-hold": "已留貨", "pre-order": "預購", "sold": "已售出"},
}
COPY = {
    "en": {
        "show": "Show sold pieces",
        "hide": "Hide sold pieces",
        "archive": "Sold archive",
        "archive_href": "/sold/",
        "active": "Available pieces",
        "all": "Include sold",
        "sold_cta": "Find me another",
        "final": "All sales final — ask us for close-ups or video before you reserve.",
        "pickup": "Pickup in Tin Hau by appointment",
        "pref_label": "Pickup or delivery",
        "pref_pickup": "Pickup in Tin Hau",
        "pref_delivery": "Hong Kong delivery",
        "pref_unsure": "Not sure yet",
        "wa_unsure": "Pickup or delivery: not sure yet",
        "unit": "separate piece",
        "good": "Good to know",
        "trust_pickup": "Pickup in Tin Hau by appointment, or delivery across Hong Kong",
        "old_trust": "Showroom pickup by appointment or delivery across Hong Kong",
        "old_final": "All sales final — ask for close-ups first.",
        "old_sold": "WhatsApp me for similar pieces",
    },
    "zh": {
        "show": "顯示已售出貨品",
        "hide": "隱藏已售出貨品",
        "archive": "已售出",
        "archive_href": "/zh/sold/",
        "active": "可供選購",
        "all": "包括已售出",
        "sold_cta": "幫我找另一件",
        "final": "所有交易不設退換——留貨前歡迎先索取近照或短片。",
        "pickup": "天后 Showroom 預約取貨",
        "pref_label": "取貨或送貨",
        "pref_pickup": "天后取貨",
        "pref_delivery": "香港送貨",
        "pref_unsure": "尚未決定",
        "wa_unsure": "取貨或送貨：尚未決定",
        "unit": "另一件",
        "good": "小提示",
        "trust_pickup": "天后 Showroom 預約取貨，或全港送貨",
        "old_trust": "Showroom 預約自取或全港送貨",
        "old_final": "所有交易不設退換——購買前請先索取近照。",
        "old_sold": "WhatsApp 我查詢同類貨品",
    },
}


def L(o, lang):
    if not o:
        return ""
    return o if isinstance(o, str) else (o.get(lang) or o.get("en") or "")


def state(p):
    s = p.get("status")
    if s in ("sold", "on-hold", "pre-order", "inquire"):
        return s
    if p.get("inquire"):
        return "inquire"
    return "available"


def money(n):
    return "HK${:,}".format(int(n or 0))


def grade_label(p, lang):
    c = p.get("condition") or {}
    g = c.get("grade") or ""
    if g == "open-box" or (g == "brand-new" and c.get("openBox")):
        return GRADES[lang]["open"] if (c.get("openBox") or g == "open-box") else GRADES[lang]["brand-new"]
    if g == "open-box":
        return GRADES[lang]["open"]
    return GRADES[lang].get("brand-new" if g == "open-box" else g, "")


def page_url(p, lang):
    return SITE + ("/zh" if lang == "zh" else "") + f"/item/{p['slug']}/"


def wa_extra(p, lang):
    bits = []
    st = state(p)
    if st != "sold" and p.get("price"):
        bits.append(money(p["price"]))
    g = grade_label(p, lang)
    if not g:
        g = SHOWN_GRADE.get((lang, p.get("slug") or ""), "")
    if g:
        bits.append(g)
    variant = L(p.get("variantLabel"), lang) or L(p.get("colour"), lang)
    if variant:
        bits.append(variant)
    if st != "sold":
        bits.append(COPY[lang]["wa_unsure"])
    return " · ".join(bits)


def wa_text(p, lang):
    name, extra, url = L(p.get("name"), lang), wa_extra(p, lang), page_url(p, lang)
    st = state(p)
    extra_bit = f" ({extra})" if extra and lang == "en" else (f"（{extra}）" if extra else "")
    if lang == "zh":
        if st == "sold":
            return f"你好 Tack, tack!，我看到「{name}」{extra_bit}。請幫我找另一件相近的貨品。\n{url}"
        if p.get("inquire") or st == "inquire":
            return f"你好 Tack, tack!，我想查詢「{name}」{extra_bit}。\n{url}"
        if st == "pre-order" or (st == "on-hold" and p.get("preorderOpen")):
            return f"你好 Tack, tack!，我想預購「{name}」{extra_bit}，到貨後可以通知我嗎？\n{url}"
        if st == "on-hold":
            return f"你好 Tack, tack!，「{name}」{extra_bit}顯示已留貨，如果重新有貨可以通知我嗎？\n{url}"
        return f"你好 Tack, tack!，我想查詢「{name}」{extra_bit}，請問還有貨嗎？\n{url}"
    if st == "sold":
        return f"Hi Tack, tack! I saw {name}{extra_bit}. Please find me another one.\n{url}"
    if p.get("inquire") or st == "inquire":
        return f"Hi Tack, tack! I'd like to inquire about {name}{extra_bit}.\n{url}"
    if st == "pre-order" or (st == "on-hold" and p.get("preorderOpen")):
        return f"Hi Tack, tack! I'd like to pre-order {name}{extra_bit}. Please let me know when it lands.\n{url}"
    if st == "on-hold":
        return f"Hi Tack, tack! {name}{extra_bit} shows as on hold. Could you let me know if it becomes available?\n{url}"
    return f"Hi Tack, tack! I'm interested in {name}{extra_bit}. Is it still available?\n{url}"


def wa_href(p, lang):
    return "https://wa.me/" + WA + "?text=" + quote(wa_text(p, lang), safe="")


def toggle_html(lang):
    c = COPY[lang]
    return (
        f'<div class="sold-toggle"><label><input type="checkbox" id="show-sold"> '
        f'<span data-sold-label>{html.escape(c["show"])}</span></label>'
        f'<a class="text-link" href="{c["archive_href"]}">{html.escape(c["archive"])}</a></div>'
    )


def buy_meta(lang):
    c = COPY[lang]
    return (
        f'<div class="pdp-buy-meta"><p class="pdp-pickup">{html.escape(c["pickup"])}</p>'
        f'<fieldset class="pdp-pref"><legend>{html.escape(c["pref_label"])}</legend>'
        f'<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="pickup"> {html.escape(c["pref_pickup"])}</label>'
        f'<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="delivery"> {html.escape(c["pref_delivery"])}</label>'
        f'<label><input type="radio" name="fulfil-pref" data-fulfil-pref value="unsure" checked> {html.escape(c["pref_unsure"])}</label>'
        f"</fieldset></div>"
    )


def patch_shop(path: Path, lang: str):
    text = path.read_text(encoding="utf-8")
    c = COPY[lang]
    text = text.replace(">Available &amp; on hold<", f">{html.escape(c['active'])}<")
    text = text.replace(">有貨及已留貨<", f">{html.escape(c['active'])}<")
    text = text.replace('value="all">Everything<', f'value="all">{html.escape(c["all"])}<')
    text = text.replace('value="all">全部<', f'value="all">{html.escape(c["all"])}<')
    if 'id="show-sold"' not in text:
        text = text.replace('<div class="grid grid-4" id="shop-grid"', toggle_html(lang) + '\n    <div class="grid grid-4" id="shop-grid"', 1)
    path.write_text(text, encoding="utf-8")


def patch_list(path: Path, lang: str):
    text = path.read_text(encoding="utf-8")
    if 'id="show-sold"' not in text:
        text = text.replace('<div class="grid grid-4" id="list-grid"', toggle_html(lang) + '\n    <div class="grid grid-4" id="list-grid"', 1)
        if 'id="show-sold"' not in text:
            text = text.replace('<div class="grid grid-4" id="list-grid"', toggle_html(lang) + '\n    <div class="grid grid-4" id="list-grid"', 1)
    path.write_text(text, encoding="utf-8")


def dedupe_good_to_know(text, lang):
    heading = COPY[lang]["good"]
    m = re.search(rf'<section class="block"><h2>{re.escape(heading)}</h2><ul class="ticks">(.*?)</ul></section>', text)
    if not m:
        text = drop_duplicate_notices(text)
        return text
    items = re.findall(r"<li>(.*?)</li>", m.group(1))
    hay = re.sub(r"<[^>]+>", " ", text[: m.start()] + text[m.end() :])
    hay_n = re.sub(r"\s+", " ", html.unescape(hay)).strip().lower()
    spec_vals = [html.unescape(re.sub(r"<[^>]+>", "", x)).strip().lower() for x in re.findall(r"<dd>(.*?)</dd>", text)]
    keep = []
    seen = set()
    for item in items:
        plain = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", item))).strip()
        key = plain.lower()
        if not plain or key in seen or key in hay_n:
            continue
        if any(val and len(val) >= 6 and val in key for val in spec_vals):
            continue
        desc = ""
        dm = re.search(r'<p class="pdp-lede">(.*?)</p>', text)
        if dm:
            desc = html.unescape(re.sub(r"<[^>]+>", "", dm.group(1))).strip().lower()
        if desc and len(key) >= 12 and key in desc:
            continue
        words = [w for w in re.findall(r"[a-z0-9\u4e00-\u9fff]+", key) if len(w) > 1]
        if desc and len(words) >= 3 and sum(1 for w in words if w in desc) >= max(3, int(len(words) * 0.7)):
            continue
        hay = (desc + " " + " ".join(spec_vals)).lower()
        if any(tok in hay and tok in key for tok in ("漆面聚碳酸酯", "polycarbonate", "ø16", "29.5")):
            continue
        rest = key
        for val in spec_vals:
            if val and len(val) > 2:
                rest = rest.replace(val, " ")
        rest = re.sub(r"[≈øØ×x,.\-–—0-9]", " ", rest)
        rest = re.sub(r"\s+", " ", rest).strip()
        if not rest or len(rest) < 8:
            continue
        seen.add(key)
        keep.append(item)
    if not keep:
        text = text[: m.start()] + text[m.end() :]
    else:
        new = f'<section class="block"><h2>{heading}</h2><ul class="ticks">' + "".join(f"<li>{x}</li>" for x in keep) + "</ul></section>"
        text = text[: m.start()] + new + text[m.end() :]
    return drop_duplicate_notices(text)


def drop_duplicate_notices(text):
    notes = [html.unescape(x).strip().lower() for x in re.findall(r'<dl class="specs cond-notes">.*?</dl>', text, re.S) for x in re.findall(r"<dd>(.*?)</dd>", x)]
    if not notes:
        return text
    def repl(m):
        items = re.findall(r"<li([^>]*)>(.*?)</li>", m.group(1))
        keep = []
        for attrs, body in items:
            plain = html.unescape(re.sub(r"<[^>]+>", "", body)).strip().lower()
            if plain and plain in notes:
                continue
            keep.append(f"<li{attrs}>{body}</li>")
        return f'<ul class="notices">{"".join(keep)}</ul>' if keep else ""
    return re.sub(r'<ul class="notices">(.*?)</ul>', repl, text, count=1)


def shown_grade(text):
    m = re.search(r'<div class="grade-row"><span>(.*?)</span>', text)
    return html.unescape(m.group(1)).strip() if m else ""


def patch_pdp(path: Path, lang: str):
    slug = path.parent.name
    p = PRODUCTS.get(slug)
    if not p:
        return
    text = path.read_text(encoding="utf-8")
    grade = shown_grade(text)
    if grade:
        SHOWN_GRADE[(lang, slug)] = grade
    c = COPY[lang]
    href = wa_href(p, lang)
    text = re.sub(r'(id="main-cta"><a class="btn" href=")[^"]+"', r'\1' + href + '"', text, count=1)
    text = re.sub(r'(id="sticky-cta">.*?href=")[^"]+"', r'\1' + href + '"', text, count=1, flags=re.S)
    if state(p) == "sold":
        text = text.replace(c["old_sold"], c["sold_cta"])
        text = text.replace(">WhatsApp me for similar pieces<", f">{c['sold_cta']}<")
    text = text.replace(c["old_final"], c["final"])
    text = text.replace(c["old_trust"], c["trust_pickup"])
    if state(p) != "sold":
        if 'class="pdp-buy-meta"' in text:
            text = re.sub(r'<div class="pdp-buy-meta">.*?</fieldset></div>', "", text, count=1, flags=re.S)
        text = re.sub(r'(<div class="cta-row" id="main-cta">.*?</div>)', r'\1' + buy_meta(lang), text, count=1, flags=re.S)
        if 'class="final-note"' not in text:
            note = f'<p class="final-note">{html.escape(c["final"])}</p>'
            if 'class="pdp-buy-meta"' in text:
                text = text.replace("</fieldset></div>", "</fieldset></div>" + note, 1)
            else:
                text = text.replace('<ul class="pdp-trust">', note + '<ul class="pdp-trust">', 1)
        elif c["final"] not in text:
            text = re.sub(r'<p class="final-note">.*?</p>', f'<p class="final-note">{html.escape(c["final"])}</p>', text, count=1)
    text = dedupe_good_to_know(text, lang)
    path.write_text(text, encoding="utf-8")


def main():
    patch_shop(ROOT / "shop/index.html", "en")
    patch_shop(ROOT / "zh/shop/index.html", "zh")
    for lang, pre in (("en", ""), ("zh", "zh/")):
        for folder in ("category", "brand", "designer"):
            for path in sorted((ROOT / pre / folder).glob("*/index.html")):
                patch_list(path, lang)
        for path in sorted((ROOT / pre / "item").glob("*/index.html")):
            patch_pdp(path, lang)
    print("patched shop, lists, and product pages")


if __name__ == "__main__":
    main()
