#!/usr/bin/env python3
"""Fill Product offers.shippingDetails with the Hong Kong delivery policy.

Google Merchant listing wants shippingRate and deliveryTime inside
offers.shippingDetails. Hong Kong delivery is free on orders of HK$1,000 or
more for small pieces. Smaller orders are quoted before you pay. Large
furniture goes by movers, quoted separately, so this script does not set
shippingRate.value to 0.

deliveryTime is a generic local window (arrange on WhatsApp, then courier or
movers), not a guaranteed arrival date. Pre-order offers use a longer
handling window because those pieces are not already in Hong Kong.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATE = "2026-10-17"

RETURN_POLICY = {
    "@type": "MerchantReturnPolicy",
    "applicableCountry": "HK",
    "returnPolicyCategory": "https://schema.org/MerchantReturnNotPermitted",
}


def delivery_time(wait_to_land: bool) -> dict:
    # Local stock is arranged after the quote. Pre-order listings are not in
    # Hong Kong yet, so they use the longer handling window. Inquire listings
    # in this catalog are already in Hong Kong and use the local window. The
    # site does not publish a day count. Inquire listings are not called pre-order.
    handling = (7, 21) if wait_to_land else (1, 7)
    return {
        "@type": "ShippingDeliveryTime",
        "handlingTime": {
            "@type": "QuantitativeValue",
            "minValue": handling[0],
            "maxValue": handling[1],
            "unitCode": "DAY",
        },
        "transitTime": {
            "@type": "QuantitativeValue",
            "minValue": 1,
            "maxValue": 7,
            "unitCode": "DAY",
        },
    }


def shipping_details(zh: bool, preorder: bool, wait_to_land: bool | None = None) -> dict:
    link = "https://tacktackstudio.com/zh/delivery/" if zh else "https://tacktackstudio.com/delivery/"
    if wait_to_land is None:
        wait_to_land = preorder
    if zh:
        name = "預購後香港送貨" if preorder else "香港送貨"
        description = (
            "香港訂單滿 HK$1,000，小件可享免費送貨。未滿門檻的訂單運費於付款前報價。"
            "大型家具由搬運公司運送，費用另計。"
        )
    else:
        name = (
            "Pre-order, then Hong Kong delivery"
            if preorder
            else "Hong Kong delivery"
        )
        description = (
            "Hong Kong delivery is free on orders of HK$1,000 or more for small pieces by courier. "
            "We quote the cost before you pay on smaller orders. "
            "Large furniture goes by movers, quoted separately."
        )
    return {
        "@type": "OfferShippingDetails",
        "name": name,
        "description": description,
        "shippingDestination": {"@type": "DefinedRegion", "addressCountry": "HK"},
        "shippingSettingsLink": link,
        "shippingRate": {"@type": "MonetaryAmount", "currency": "HKD"},
        "deliveryTime": delivery_time(wait_to_land),
    }


def patch_offer(offer: dict, zh: bool, inquire: bool = False) -> bool:
    changed = False
    availability = offer.get("availability") or ""
    if availability.endswith("/Reserved"):
        offer["availability"] = "https://schema.org/OutOfStock"
        changed = True
        availability = offer["availability"]
    if "shippingDetails" not in offer and "price" not in offer:
        return changed
    if "shippingDetails" not in offer:
        return changed
    # Inquire listings are not pre-orders, and they are already in Hong Kong.
    # Do not label the offer Pre-order, and do not use the longer handling window.
    preorder = availability.endswith("/PreOrder") and not inquire
    new_details = shipping_details(zh, preorder, wait_to_land=preorder)
    if offer.get("shippingDetails") != new_details:
        offer["shippingDetails"] = new_details
        changed = True
    if "hasMerchantReturnPolicy" not in offer:
        offer["hasMerchantReturnPolicy"] = RETURN_POLICY
        changed = True
    return changed


def inquire_slugs() -> set[str]:
    catalog = json.loads((ROOT / "data/products.json").read_text(encoding="utf-8"))
    return {p["slug"] for p in catalog.get("products", []) if p.get("inquire")}


def patch_html(path: Path, inquire: bool = False) -> bool:
    text = path.read_text(encoding="utf-8")
    if 'type="application/ld+json"' not in text:
        return False
    zh = "zh" in path.relative_to(ROOT).parts
    changed = False

    def repl(match: re.Match) -> str:
        nonlocal changed
        data = json.loads(match.group(1))
        nodes = data.get("@graph", [data] if isinstance(data, dict) else [])
        touched = False
        for node in nodes:
            if not isinstance(node, dict):
                continue
            types = node.get("@type", [])
            if isinstance(types, str):
                types = [types]
            offers = node.get("offers")
            if "Product" in types and isinstance(offers, dict):
                if patch_offer(offers, zh, inquire):
                    touched = True
            if touched and "dateModified" in node and set(types) & {"ItemPage", "WebPage", "CollectionPage"}:
                node["dateModified"] = DATE
        if not touched:
            return match.group(0)
        changed = True
        raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        return '<script type="application/ld+json">' + raw + "</script>"

    new = re.sub(r'<script type="application/ld\+json">(.*?)</script>', repl, text, flags=re.S)
    if changed and new != text:
        path.write_text(new, encoding="utf-8")
    return changed


def main() -> None:
    n = 0
    inquire = inquire_slugs()
    for path in sorted(ROOT.rglob("index.html")):
        if "assets" in path.parts:
            continue
        if patch_html(path, path.parent.name in inquire):
            n += 1
            print(path.relative_to(ROOT))
    print(f"{n} pages")
    subprocess.check_call([sys.executable, str(ROOT / "scripts" / "build-merchant-feed.py")])


if __name__ == "__main__":
    main()
