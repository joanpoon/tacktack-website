#!/usr/bin/env python3
"""Tighten thin English titles and a few catalog descriptions.

Traditional Chinese copy is applied separately by scripts/apply-zh-seo.py.
This script only edits English pages, plus the English delivery meta typo.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from html import escape as html_escape
from html import unescape as html_unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SUFFIX = " | Tack, tack!"
DATE = "2026-10-17"
# Homepage copy moved with Drop 07. Other pages keep DATE.
HOME_DATE = "2026-11-12"

# title, and description only when it should change. None keeps the description.
PAGES = {
    "index.html": (
        "Tack, tack! · This week's drop: AKARI and NouNou",
        "Hong Kong design shop. This week's drop: AKARI and NouNou. Prices are on the page. Enquire on WhatsApp.",
    ),
    "shop/index.html": (
        None,
        "Shop designer lighting, seating, tables and objects in Hong Kong, including this week's AKARI and NouNou, plus &Tradition, HAY, DULTON and Heller. Prices are on each page. Enquire on WhatsApp.",
    ),
    "brand/dulton/index.html": (
        "DULTON Double Face clocks, Hong Kong | Tack, tack!",
        None,
    ),
    "brand/isamu-noguchi-akari/index.html": (
        "Isamu Noguchi AKARI Lamps Hong Kong | Tack, tack!",
        None,
    ),
    "delivery/index.html": (
        None,
        "Showroom pickup by appointment or delivery across Hong Kong, quoted on WhatsApp before you pay. Small pieces by courier, large furniture by movers.",
    ),
    "item/akari-30a/index.html": (
        "AKARI 30A pendant, Hong Kong | Tack, tack!",
        "An Isamu Noguchi AKARI 30A pendant in Hong Kong. Washi over bamboo ribbing, handmade in Gifu. Enquire on WhatsApp.",
    ),
    "item/andtradition-flowerpot-vp9-dark-green/index.html": (
        "&Tradition Flowerpot VP9 Dark Green, Hong Kong | Tack, tack!",
        None,
    ),
    "item/andtradition-flowerpot-vp9-matt-black/index.html": (
        "&Tradition Flowerpot VP9 Matt Black, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Matt Black, Excellent. HK$1,280 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-matt-black-sold/index.html": (
        "Sold: &Tradition Flowerpot VP9, Matt Black | Tack, tack!",
        "&Tradition Flowerpot VP9 portable lamp in Matt Black has found a new home. WhatsApp us for something similar.",
    ),
    "item/andtradition-flowerpot-vp9-matt-white/index.html": (
        "&Tradition Flowerpot VP9 Matt White, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Matt White, Excellent. HK$1,250 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-matt-light-grey/index.html": (
        "&Tradition Flowerpot VP9 Matt Light Grey, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Matt Light Grey, Excellent. HK$1,250 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-tangy-pink/index.html": (
        "&Tradition Flowerpot VP9 Tangy Pink, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Tangy Pink, Excellent. HK$1,280 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-cobalt-blue/index.html": (
        "&Tradition Flowerpot VP9 Cobalt Blue, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Cobalt Blue, Excellent. HK$1,280 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-stone-blue/index.html": (
        "&Tradition Flowerpot VP9 Stone Blue, Hong Kong | Tack, tack!",
        "&Tradition Flowerpot VP9 in Stone Blue, Excellent. HK$1,280 in Hong Kong. New retail about HK$1,740.",
    ),
    "item/andtradition-flowerpot-vp9-mustard/index.html": (
        "&Tradition Flowerpot VP9 Mustard, Hong Kong | Tack, tack!",
        None,
    ),
    "item/andtradition-flowerpot-vp9-swim-blue-excellent/index.html": (
        "&Tradition Flowerpot VP9 Swim Blue, Excellent, Hong Kong | Tack, tack!",
        None,
    ),
    "item/andtradition-flowerpot-vp9-swim-blue-good/index.html": (
        "&Tradition Flowerpot VP9 Swim Blue, Good, Hong Kong | Tack, tack!",
        None,
    ),
    "item/andtradition-journey-wall-lamp-shy2/index.html": (
        "Sold: &Tradition Journey SHY2 wall lamp | Tack, tack!",
        "&Tradition Journey SHY2 wall lamp has found a new home. WhatsApp us for something similar.",
    ),
    "item/hay-barro-bowl-light-blue/index.html": (
        "Sold: HAY Barro Bowl Set of 2 · Light blue | Tack, tack!",
        "HAY Barro Bowl Set of 2 · Light blue has found a new home. WhatsApp us for something similar.",
    ),
    "item/hay-barro-plate-18-off-white/index.html": (
        "Sold: HAY Barro Plate Set of 2 Φ18 · Off-white | Tack, tack!",
        "HAY Barro Plate Set of 2 Φ18 · Off-white has found a new home. WhatsApp us for something similar.",
    ),
    "item/akari-40dl/index.html": (
        "AKARI 40DL pendant, Hong Kong | Tack, tack!",
        "A spherical Isamu Noguchi AKARI 40DL pendant in Hong Kong. Washi over bamboo ribbing, handmade in Gifu. Brand new. Enquire on WhatsApp.",
    ),
    "item/akari-40dl-sold/index.html": (
        "Sold: Isamu Noguchi AKARI 40DL Pendant | Tack, tack!",
        "Isamu Noguchi AKARI 40DL pendant, a spherical washi shade on bamboo ribbing, has found a new home. WhatsApp us for something similar.",
    ),
    "item/akari-1n/index.html": (
        "Sold: Isamu Noguchi AKARI 1N table lamp | Tack, tack!",
        "Isamu Noguchi AKARI 1N table lamp, washi over bamboo ribbing, has found a new home. WhatsApp us for something similar.",
    ),
    "item/akari-1at-unused/index.html": (
        "Sold: Isamu Noguchi AKARI 1AT, unused, with box, no original bulb | Tack, tack!",
        "The unused Isamu Noguchi AKARI 1AT, with box and no original bulb, has found a new home. WhatsApp us for something similar. The brand-new 1AT is still available.",
    ),
    "item/ilkw-lighting-docking-station-04-pendant-snowman-8/index.html": (
        "Sold: ILKW Lighting Docking Station 04 Pendant set with a Snowman 8 | Tack, tack!",
        "ILKW Lighting Docking Station 04 Pendant set with a Snowman 8 has found a new home. WhatsApp us for something similar. The Lighting Docking Station 08 Mirror set is still available.",
    ),
    "item/akari-1a/index.html": (
        "Sold: Isamu Noguchi AKARI 1A table lamp | Tack, tack!",
        "Isamu Noguchi AKARI 1A table lamp, washi over bamboo ribbing, has found a new home. WhatsApp us for something similar.",
    ),
    "item/miyoshi-rug-white-sold/index.html": (
        "Sold: Miyoshi rug · White | Tack, tack!",
        "Miyoshi rug · White has found a new home. WhatsApp us for something similar.",
    ),
    "item/ring-a-date-calendar-green-sold/index.html": (
        "Sold: Ring-a-Date calendar · Green | Tack, tack!",
        "Ring-a-Date calendar · Green has found a new home. WhatsApp us for something similar.",
    ),
    "item/ilkw-lighting-docking-station-08-mirror-snowman-8-sold/index.html": (
        "Sold: ILKW Lighting Docking Station 08 Mirror set with a Snowman 8 | Tack, tack!",
        "ILKW Lighting Docking Station 08 Mirror set with a Snowman 8 has found a new home. WhatsApp us for something similar.",
    ),
    "item/akari-22n-sold/index.html": (
        "Sold: Isamu Noguchi AKARI 22N table lamp | Tack, tack!",
        "Isamu Noguchi AKARI 22N table lamp, washi over bamboo ribbing, has found a new home. WhatsApp us for something similar.",
    ),
    "item/vitra-the-chair-collection-poster-sold/index.html": (
        "Sold: Vitra Design Museum The Chair Collection poster | Tack, tack!",
        "Vitra Design Museum The Chair Collection poster has found a new home. WhatsApp us for something similar.",
    ),
    "item/nounou-potpot-blue/index.html": (
        "NouNou PotPot · Blue | Tack, tack!",
        "NouNou PotPot in blue. Brand new, in Hong Kong now.",
    ),
    "item/nounou-potpot-blue-sold/index.html": (
        "Sold: NouNou PotPot · Blue | Tack, tack!",
        "NouNou PotPot · Blue has found a new home. WhatsApp us for something similar.",
    ),
    "item/andtradition-mist-pendant-ap15/index.html": (
        "&Tradition Mist AP15 pendant, Hong Kong | Tack, tack!",
        None,
    ),
    "item/heller-swell-mini-blue/index.html": (
        "Sold: Heller Swell Mini · Blue | Tack, tack!",
        "Heller Swell Mini in Blue has found a new home. WhatsApp us for something similar.",
    ),
    "item/hay-door-mat-trio-blue/index.html": (
        "Sold: HAY Door Mat (Trio) · Blue | Tack, tack!",
        "HAY Door Mat (Trio) · Blue has found a new home. WhatsApp us for something similar.",
    ),
    "item/heller-swell-mini-red-orange/index.html": (
        "Sold: Heller Swell Mini · Red Orange | Tack, tack!",
        "Heller Swell Mini in Red Orange has found a new home. WhatsApp us for something similar.",
    ),
    "item/hay-tint-wineglass-clear/index.html": (
        None,
        "HAY Tint wine glasses, set of two, clear. Brand new, with the original box. Sold at Tack, tack! in Hong Kong. No price is shown. WhatsApp +852 6507 0791.",
    ),
    "item/hay-tint-wineglass-pink-yellow/index.html": (
        None,
        "HAY Tint wine glasses, set of two: pink bowls, yellow stems. Brand new, with the original box. Sold at Tack, tack! in Hong Kong. No price is shown. WhatsApp +852 6507 0791.",
    ),
}

# Weekly homepage titles live in PAGES (English) and data/zh-seo.json (繁中).
# The intro under the slogan is not the week's drop line, so this script does not rewrite it.
LEDE = {}

TINT = {
    "item/hay-tint-wineglass-clear/index.html": {
        "name": "Tint Wine Glass, set of 2 · Clear",
        "image": "https://tacktackstudio.com/assets/products/hay-tint-wineglass-clear/1.jpg",
        "brand": "HAY",
        "category": "Decor & Objects",
    },
    "item/hay-tint-wineglass-pink-yellow/index.html": {
        "name": "Tint Wine Glass, set of 2 · Pink / Yellow",
        "image": "https://tacktackstudio.com/assets/products/hay-tint-wineglass-pink-yellow/1.jpg",
        "brand": "HAY",
        "category": "Decor & Objects",
    },
    "zh/item/hay-tint-wineglass-clear/index.html": {
        "name": "Tint 酒杯（兩隻裝）· 透明",
        "image": "https://tacktackstudio.com/assets/products/hay-tint-wineglass-clear/1.jpg",
        "brand": "HAY",
        "category": "擺設及家品",
    },
    "zh/item/hay-tint-wineglass-pink-yellow/index.html": {
        "name": "Tint 酒杯（兩隻裝）· 粉紅／黃色",
        "image": "https://tacktackstudio.com/assets/products/hay-tint-wineglass-pink-yellow/1.jpg",
        "brand": "HAY",
        "category": "擺設及家品",
    },
}


def set_attr(html: str, pattern: str, value: str) -> str:
    esc = html_escape(value, quote=True)
    new, n = re.subn(pattern, rf"\g<1>{esc}\g<2>", html, count=1)
    if n != 1:
        raise SystemExit(f"Expected one match for {pattern!r} in a page, found {n}")
    return new


def short_title(title: str) -> str:
    return title[: -len(SUFFIX)] if title.endswith(SUFFIX) else title


def update_ld(html: str, title: str | None, description: str | None, date: str = DATE) -> str:
    short = short_title(title) if title else None

    def repl(match: re.Match) -> str:
        data = json.loads(match.group(1))
        nodes = data.get("@graph", [data])
        for node in nodes:
            types = node.get("@type", [])
            if isinstance(types, str):
                types = [types]
            if set(types) & {"ItemPage", "CollectionPage", "WebPage"}:
                if short:
                    node["name"] = short
                if description:
                    node["description"] = description
                if "dateModified" in node:
                    node["dateModified"] = date
        raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        return '<script type="application/ld+json">' + raw + "</script>"

    return re.sub(r'<script type="application/ld\+json">(.*?)</script>', repl, html, count=1, flags=re.S)


def apply_meta(path: Path, title: str | None, description: str | None, date: str = DATE) -> None:
    html = path.read_text(encoding="utf-8")
    if title:
        html = re.sub(
            r"<title>.*?</title>",
            "<title>" + html_escape(title, quote=False) + "</title>",
            html,
            count=1,
            flags=re.S,
        )
        html = set_attr(html, r'(<meta property="og:title" content=")[^"]*(")', title)
        if 'name="twitter:title"' in html:
            html = set_attr(html, r'(<meta name="twitter:title" content=")[^"]*(")', title)
    if description:
        html = set_attr(html, r'(<meta name="description" content=")[^"]*(")', description)
        html = set_attr(html, r'(<meta property="og:description" content=")[^"]*(")', description)
        if 'name="twitter:description"' in html:
            html = set_attr(html, r'(<meta name="twitter:description" content=")[^"]*(")', description)
    html = update_ld(html, title, description, date)
    path.write_text(html, encoding="utf-8")


def ensure_tint_product(path: Path, spec: dict) -> None:
    html = path.read_text(encoding="utf-8")
    desc_m = re.search(r'<meta name="description" content="([^"]*)"', html)
    if not desc_m:
        raise SystemExit(f"{path} missing description")
    description = html_unescape(desc_m.group(1))
    rel = path.relative_to(ROOT).as_posix()
    lang = "zh" if rel.startswith("zh/") else "en"
    url_path = "/" + str(path.parent.relative_to(ROOT)).replace("\\", "/") + "/"
    if url_path.startswith("/item/") or url_path.startswith("/zh/"):
        url = "https://tacktackstudio.com" + url_path
    else:
        raise SystemExit(f"Unexpected tint path {rel}")

    def repl(match: re.Match) -> str:
        data = json.loads(match.group(1))
        nodes = data.get("@graph", [])
        if any(n.get("@type") == "Product" for n in nodes if isinstance(n, dict)):
            raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
            return '<script type="application/ld+json">' + raw + "</script>"
        product = {
            "@type": "Product",
            "@id": url + "#product",
            "name": spec["name"],
            "description": description,
            "url": url,
            "image": [spec["image"]],
            "brand": {"@type": "Brand", "name": spec["brand"]},
            "category": spec["category"],
            "offers": {
                "@type": "Offer",
                "url": url,
                "availability": "https://schema.org/SoldOut",
                "seller": {
                    "@type": "OnlineStore",
                    "@id": "https://tacktackstudio.com/#org",
                    "name": "Tack, tack!",
                },
                "itemCondition": "https://schema.org/NewCondition",
            },
        }
        nodes.insert(0, product)
        for node in nodes:
            types = node.get("@type", [])
            if isinstance(types, str):
                types = [types]
            if "ItemPage" in types:
                node["mainEntity"] = {"@id": url + "#product"}
                node["description"] = description
                node["dateModified"] = DATE
                node["inLanguage"] = "zh-Hant-HK" if lang == "zh" else "en"
        data["@graph"] = nodes
        raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        return '<script type="application/ld+json">' + raw + "</script>"

    html = re.sub(r'<script type="application/ld\+json">(.*?)</script>', repl, html, count=1, flags=re.S)
    path.write_text(html, encoding="utf-8")


def main() -> None:
    for rel, (title, description) in PAGES.items():
        apply_meta(ROOT / rel, title, description, HOME_DATE if rel == "index.html" else DATE)
        print("meta", rel)
    for rel, (old, new) in LEDE.items():
        path = ROOT / rel
        html = path.read_text(encoding="utf-8")
        if old not in html:
            if new in html:
                print("lede already", rel)
                continue
            raise SystemExit(f"Lede not found in {rel}")
        path.write_text(html.replace(old, new, 1), encoding="utf-8")
        print("lede", rel)
    for rel, spec in TINT.items():
        ensure_tint_product(ROOT / rel, spec)
        print("tint", rel)
    subprocess.check_call([sys.executable, str(ROOT / "scripts" / "build-merchant-feed.py")])


if __name__ == "__main__":
    main()
