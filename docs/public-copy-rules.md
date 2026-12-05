# Public copy rules

Source of truth for tacktackstudio.com product and site copy.

Joan locked these on **21 Oct 2026** after rejects on [PR #57](https://github.com/joanpoon/tacktack-website/pull/57) and the follow-up copy cleanup. The checker reads the JSON block at the bottom of this file. Do not add a banned phrase unless Joan re-locks it and this file is updated first.

**23 Oct 2026.** Joan lifted the ban on `with box` / `boxed` / `連盒` next to Brand new / 全新. Her words: "980 is brand new without box 1080 is brand new with box". `Brand new, with box`, `Brand new, without box`, 「全新連盒」, and 「全新，不連盒」 are allowed on any SKU. The `brand-new-boxed` rule and its Flowerpot VP9-only exception are removed.

**5 Nov 2026.** Joan locked three more fails. Holds never have an end date. Every public order is a flat 30% deposit. A SKU / 貨號 in a sentence fails; a labeled field does not.

**8 Nov 2026.** Joan widened the privacy bans. Vendor, freight forwarder, supplier shipping, a purchase city or date, wholesale source, and named suppliers such as Lamp Twist stay off public pages. Customer delivery, “Made in …”, the selling price, and Heller’s “in collaboration with MoMA” stay.

**2 Dec 2026.** The 1 Dec pages still had review labels and a Thursday-locked drop. Review labels never ship. Drop day is set each week, not locked to Thursday (Joan, 25 Nov 2026). `homepageDrop` is only the rail’s slug list. `renderHome()` in `assets/js/site.js` pins that rail and does not write a weekday. `#drop-date` is fixed text (“A new drop every week”), the same kind of standing line as the announce bar and the facts “New pieces” / 「上新」 sentence. Those are templates. A homepage title or lede may name Thursday only when every pinned piece’s `newFrom` (or `dropDate`, when `newFrom` is empty) falls on a Thursday. `Fresh Thursday`, `every Thursday`, `逢星期四上新`, and `每週四上新` still fail in a Thursday week. They are the standing label.

Live catalog copy lives in:

- `data/products.json` (names, descriptions, details, condition notes)
- `data/zh-seo.json` (Traditional Chinese titles and meta)
- `item/<slug>/index.html` and `zh/item/<slug>/index.html` (PDPs)
- `brand/<slug>/` and `zh/brand/<slug>/` (brand pages)
- `llms.txt` / `llms-full.txt`
- Help and listing pages (`condition/`, `faq/`, `shop/`, homepage, and the `/zh/` twins)

## Before you show Joan

From the repo root:

```bash
python3 scripts/check-public-copy.py --all
```

That is the same check GitHub Actions runs on every pull request. The Action scans files changed against the PR base. When the rules, the checker, or the workflow change, it also runs `--all`. Run `--all` locally before you open a PR.

Scan only what you edited, against `origin/main`:

```bash
python3 scripts/check-public-copy.py
```

A failing run prints the file, the rule id, and the matched phrase. Fix the copy or, if Joan has re-locked an exception, add it to this file.

## Exceptions (Joan-locked)

Use these exact sentences only on the listed public slugs / SKUs. They exist so the checks do not false-hold locked shop language.

### Heller Swell — official dealer

Heller Swell pages may say we are an official dealer. Not exclusive. Not sole.

| Public name | Slug | SKU |
| --- | --- | --- |
| Swell Wall Catchall · White | `heller-swell-white` | `TT-SWE-0001` |
| Swell Mini · Red Orange | `heller-swell-mini-red-orange` | `TT-SWE-0002` |
| Swell Mini · Cream | `heller-swell-mini-cream` | `TT-SWE-0003` |
| Swell Mini · Blue | `heller-swell-mini-blue` | `TT-SWE-0004` |
| Swell Wall Catchall · Red Orange | `heller-swell-red-orange` | `TT-SWE-0007` |
| Swell Wall Catchall · Blue | `heller-swell-blue` | *(no SKU in `data/products.json`)* |

`heller-swell-mini-cream` also keeps the old slug `heller-swell-mini-white`. The Heller brand pages and the `brands.Heller.officialDealer` field in `data/products.json` may use the same line.

Allowed sentence (EN): `Official Heller dealer` (the brand page short form `Official dealer` is the same lock)
Allowed sentence (ZH): `Heller 官方授權經銷商`

### Heller × MoMA — design history

The collaboration line stays. Do not add bare `MoMA` to `privacy-named-supplier`.

Allowed (EN): `in collaboration with MoMA`
Allowed (ZH): `並與 MoMA 合作發佈`

`bought from MoMA`, `purchased from MoMA`, and `from MoMA Design Store` stay banned under `privacy-source`.

## Banned phrases

Clear bans. The checker fails closed on these.

| Rule | Do not write | Notes |
| --- | --- | --- |
| `unit-comparison` | Comparing one unit to another on the same PDP | Other colours in the range are fine. “This Good lamp vs the Excellent one on this page” is not. Applies to product records and `item/` PDPs only. |
| `site-mechanics` | `page stays up with no price`, `confirm rechargeable before you pay`, `no sign noted`, and close variants (`no marks noted`, `stays up with no price`) | Sold pages say the piece found a new home. Do not explain site behaviour. |
| `previously-on-display` | `previously on display`, `was on display`, `曾作展示`, `曾經展示`, `之前展示` | Unless Joan re-locks it. The condition-grade sentence “shown in a showroom or shop” / 「曾於陳列室或店舖展示」 stays. |
| `no-original-box` | `may have no original box`, `no original box`, `可能沒有原盒`, `不附原盒` | Unless Joan re-locks it. |
| `flowerpot-zh-name` | `花盆燈` | House name is **Flowerpot 燈**. |
| `katakana-middle-dot` | `・` (U+30FB) | Use `·` (U+00B7). |
| `raw-sku` | Bare `TT-XXX-0000` codes in public body copy, including `貨號 TT-…` in a sentence | JSON-LD `sku`, catalog `sku`, a `<dt>SKU</dt>` / `<dt>貨號</dt>` field, `SKU:` / `貨號：`, and the WhatsApp prefill `(SKU …)` / `（貨號 …）` stay. Do not drop a code into a caption, facts sentence, or story. |
| `hold-end` | `hold until`, `up to N days`, `保留至`, `最長 N 天`, and the old table’s `最多 N 天` / `最多留貨 N 天` | Holds never have an end date. Weight lines such as “holds up to 7 kg” / 「最多承重 7 kg」 stay. |
| `deposit-tier` | Under HK$1,500 full pay, HK$10,000+ at 20%, or any public deposit other than a flat 30% | “A 30% deposit reserves every order” / 「每張訂單付 30% 訂金即可留貨」 stays. “Refund you in full” / 「全數退款」 stays. Price filters such as “HK$1,500–5,000” stay. |
| `exclusive-dealer` | exclusive / sole dealer, 獨家, 唯一授權 | Heller is official, not exclusive. |
| `privacy-cost` | unit cost, our cost, purchase cost, 成本, 進貨價 | Public retail “what does it cost?” is fine. |
| `privacy-source` | bought from, sourced from, supplier, 供應商, 入貨自, MoMA Design Store | Origin like “Made in Japan” / 「日本直送」 is fine. Bare MoMA stays, including Heller “in collaboration with MoMA”. |
| `privacy-qty` | `qty`, stock quantity, `庫存 3` | “In stock in Hong Kong” / 現貨 is fine. |
| `privacy-address` | showroom address, street-level address | “We share the address when you book” is fine. |
| `privacy-vendor` | `vendor`, `vendors`, 廠商, 賣家供應 | Supplier-side vendor wording. |
| `privacy-forwarder` | freight forwarder, `forwarder`, freight agent, 貨代, 貨運代理, 貨運公司 | Purchase logistics. Local delivery, courier, “to your door”, and “Japan air freight” to the customer stay. |
| `privacy-supplier-ship` | supplier shipping, shipped from supplier, freight from supplier, 供應商出貨 | Inbound freight from a supplier. Not a customer shipping fee. |
| `privacy-purchase-place` | bought / purchased / sourced in a city, purchase date, bought on YYYY, 在大阪購入, 入貨日期 | Where or when we bought it. “Made in Japan” / 日本製造 stays. |
| `privacy-wholesale` | wholesale from, at wholesale, 批發自, 批發價入 | Purchase source. “Wholesale lighting” as a design category stays. |
| `privacy-named-supplier` | Lamp Twist, LampTwist, lamp twist. Add the next internal name to `names`. | Never public. The checker matches spaces and hyphens loosely. Do not add bare MoMA. |
| `review-label` | `announce-label` as a class or id. The phrases `Current line` and `現時這句`. `Draft`, `Option`, and `New line` only as a label: `>Draft<`, `>Option<`, `>New line<`, or the whole text inside `.announce-label` | Ordinary prose stays: “color options”, “a draft stopper”, “new line of furniture”. Internal comments and review chips never ship. |
| `thursday-locked-drop` | A drop line baked to Thursday: `Fresh Thursday`, `every Thursday`, `Thursdays`, `逢星期四`, `逢週四`, `每週四`, `每星期四`. The same day name used as a standing label in the announce bar or in `assets/js/strings.js` | Homepage copy may name this Thursday (`This Thursday's drop`, `星期四上新`, `本週四`) only when that week’s `homepageDrop` dates are all Thursday. `New pieces every Thursday` and `逢星期四上新` still fail on the homepage: they are the fixed template. A Thursday that is not a drop line stays, including “on a Thursday afternoon”. |

<!-- check-public-copy:rules -->
```json
{
  "locked": "2026-10-21",
  "updated": "2026-12-02",
  "source": "Joan locks from 21 Oct 2026 rejects on PR #57 and follow-ups. 23 Oct 2026 lifted brand-new-boxed. 5 Nov 2026 added hold-end, deposit-tier, and a tighter raw-sku body ban. 8 Nov 2026 widened privacy bans: vendor, forwarder, supplier shipping, purchase city and date, wholesale source, and named suppliers. 2 Dec 2026 added review-label and thursday-locked-drop after the 1 Dec leak. Drop day is set each week (25 Nov 2026), not locked to Thursday.",
  "scan": {
    "globs": [
      "data/products.json",
      "data/zh-seo.json",
      "llms.txt",
      "llms-full.txt",
      "index.html",
      "shop/index.html",
      "sold/index.html",
      "product/index.html",
      "condition/index.html",
      "faq/index.html",
      "about/index.html",
      "contact/index.html",
      "delivery/index.html",
      "how-to-buy/index.html",
      "item/**/index.html",
      "brand/**/index.html",
      "category/**/index.html",
      "zh/index.html",
      "zh/shop/index.html",
      "zh/sold/index.html",
      "zh/product/index.html",
      "zh/condition/index.html",
      "zh/faq/index.html",
      "zh/about/index.html",
      "zh/contact/index.html",
      "zh/delivery/index.html",
      "zh/how-to-buy/index.html",
      "zh/item/**/index.html",
      "zh/brand/**/index.html",
      "zh/category/**/index.html",
      "assets/js/strings.js"
    ]
  },
  "sku_allowed": [
    "\"sku\"\\s*:\\s*\"TT-[A-Z]{3}-\\d{4}\"",
    "\"name\"\\s*:\\s*\"(?:SKU|貨號)\"\\s*,\\s*\"value\"\\s*:\\s*\"TT-[A-Z]{3}-\\d{4}\"",
    "<dt>\\s*(?:SKU|貨號)\\s*</dt>\\s*<dd>\\s*TT-[A-Z]{3}-\\d{4}\\s*</dd>",
    "(?:SKU|貨號)\\s*[:：]\\s*TT-[A-Z]{3}-\\d{4}",
    "(?:SKU|%E8%B2%A8%E8%99%9F)%20TT-[A-Z]{3}-\\d{4}"
  ],
  "exceptions": [
    {
      "id": "heller-dealer",
      "locked": "Official dealer, not exclusive or sole",
      "slugs": [
        "heller-swell-white",
        "heller-swell-mini-red-orange",
        "heller-swell-mini-cream",
        "heller-swell-mini-blue",
        "heller-swell-red-orange",
        "heller-swell-blue",
        "heller-swell-mini-white"
      ],
      "skus": [
        "TT-SWE-0001",
        "TT-SWE-0002",
        "TT-SWE-0003",
        "TT-SWE-0004",
        "TT-SWE-0007"
      ],
      "path_prefixes": [
        "brand/heller/",
        "zh/brand/heller/"
      ],
      "brand_keys": ["Heller"],
      "phrases": [
        "Official Heller dealer",
        "Official dealer",
        "Heller 官方授權經銷商"
      ]
    }
  ],
  "bans": [
    {
      "id": "unit-comparison",
      "scope": "pdp",
      "reason": "Do not compare one unit to another on the same PDP.",
      "patterns": [
        "compared (?:to|with) (?:the )?(?:other|excellent|good|fair|display)",
        "unlike the (?:other|excellent|good|fair|display)",
        "cheaper than the",
        "more (?:marks|wear|scratches) than",
        "this (?:one|piece|lamp|unit) .{0,40} than the (?:other|excellent|good|fair)",
        "比另一[盞件個]",
        "比那[盞件個]",
        "相比另一",
        "另一盞"
      ]
    },
    {
      "id": "site-mechanics",
      "scope": "all",
      "reason": "Do not explain site mechanics on public pages.",
      "patterns": [
        "page stays up",
        "stays up with no price",
        "with no price",
        "confirm rechargeable before you pay",
        "confirm (?:it is )?rechargeable",
        "no sign noted",
        "no signs? (?:were )?noted",
        "no marks?(?: were)? noted",
        "separate listing",
        "頁面會?保留",
        "不標價錢",
        "沒有標價",
        "確認可充電",
        "未見(?:痕跡|記號|劃痕)",
        "沒有記號"
      ]
    },
    {
      "id": "previously-on-display",
      "scope": "all",
      "reason": "Do not say previously on display unless Joan re-locks it.",
      "patterns": [
        "previously on display",
        "previously displayed",
        "was on display",
        "曾作展示",
        "曾經展示",
        "之前展示",
        "先前展示",
        "先前陳列",
        "曾作陳列"
      ]
    },
    {
      "id": "no-original-box",
      "scope": "all",
      "reason": "Do not say the piece may have no original box unless Joan re-locks it.",
      "patterns": [
        "may have no original box",
        "may not have (?:the )?(?:original )?box",
        "no original box",
        "可能沒有原盒",
        "或不附原盒",
        "不附原盒",
        "沒有原盒"
      ]
    },
    {
      "id": "flowerpot-zh-name",
      "scope": "all",
      "reason": "House name is Flowerpot 燈, not 花盆燈.",
      "patterns": ["花盆燈"]
    },
    {
      "id": "katakana-middle-dot",
      "scope": "all",
      "reason": "Use middle dot U+00B7 (·), not katakana middle dot U+30FB (・).",
      "patterns": ["・"]
    },
    {
      "id": "raw-sku",
      "scope": "all",
      "reason": "Raw SKU / 貨號 codes stay out of public body copy. Labeled fields and the percent-encoded WhatsApp prefill stay.",
      "patterns": [
        "\\bTT-[A-Z]{3}-\\d{4}\\b",
        "貨號\\s*TT-[A-Z]{3}-\\d{4}"
      ]
    },
    {
      "id": "hold-end",
      "scope": "all",
      "reason": "Holds never have an end date.",
      "patterns": [
        "holds?\\s+until",
        "up to \\d+\\s+days?",
        "保留至",
        "最長(?:留貨)?\\s*\\d+\\s*天",
        "最多(?:留貨)?\\s*\\d+\\s*天",
        "留貨最多\\s*\\d+\\s*天"
      ]
    },
    {
      "id": "deposit-tier",
      "scope": "all",
      "reason": "Public deposit is a flat 30%. No under-HK$1,500 full pay, no HK$10,000+ 20%, no other rate.",
      "patterns": [
        "under\\s+HK\\$\\s*1[,.]?500",
        "HK\\$\\s*1[,.]?500\\s*以下",
        "HK\\$\\s*1[,.]?500\\s*(?:–|—|-|to|至)\\s*(?:HK\\$\\s*)?9[,.]?999",
        "HK\\$\\s*10[,.]?000\\s*(?:and above|or above|以上|或以上|\\+)",
        "full pay(?:ment)?",
        "pay in full",
        "deposit or in full",
        "付訂金或全數",
        "全數付款",
        "不設留貨",
        "(?<!\\d)(?!30\\s*[%％])\\d{1,2}\\s*[%％]\\s*(?:deposit|訂金)",
        "(?:deposit|訂金)\\s*(?:of\\s+)?(?<!\\d)(?!30\\s*[%％])\\d{1,2}\\s*[%％]"
      ]
    },
    {
      "id": "exclusive-dealer",
      "scope": "all",
      "reason": "Heller is an official dealer, not exclusive or sole.",
      "patterns": [
        "exclusive(?:ly)? (?:heller )?dealer",
        "sole(?:\\s+|-)(?:heller )?dealer",
        "獨家(?:授權)?(?:經銷|代理)",
        "唯一授權"
      ]
    },
    {
      "id": "privacy-cost",
      "scope": "all",
      "reason": "Cost price stays private.",
      "patterns": [
        "unit cost",
        "our cost",
        "purchase cost",
        "landed cost",
        "成本",
        "進貨價",
        "入貨價"
      ]
    },
    {
      "id": "privacy-source",
      "scope": "all",
      "reason": "Purchase source and supplier names stay private.",
      "patterns": [
        "bought from",
        "purchased from",
        "sourced from",
        "\\bsupplier\\b",
        "供應商",
        "供貨商",
        "入貨自",
        "購自",
        "買自",
        "\\bMoMA\\s+Design\\s+Store\\b"
      ]
    },
    {
      "id": "privacy-qty",
      "scope": "all",
      "reason": "Stock quantity stays private.",
      "patterns": [
        "\\bqty\\b",
        "stock quantity",
        "\\d+\\s+(?:units|pcs|pieces) in (?:stock|warehouse)",
        "庫存\\s*\\d",
        "倉庫尚[有餘]"
      ]
    },
    {
      "id": "privacy-address",
      "scope": "all",
      "reason": "Showroom street address stays private.",
      "patterns": [
        "showroom\\s+address",
        "陳列室地址",
        "showroom.{0,24}(?:street|road|avenue|lane|floor)",
        "\\b\\d{1,4}\\s+[A-Za-z][\\w'.-]*(?:\\s+[A-Za-z][\\w'.-]*){0,4}\\s+(?:Street|St\\.|Road|Rd\\.|Avenue|Ave\\.|Lane|Drive|Floor)\\b"
      ]
    },
    {
      "id": "privacy-vendor",
      "scope": "all",
      "reason": "Supplier-side vendor wording stays private.",
      "patterns": [
        "\\bvendors?\\b",
        "廠商",
        "賣家供應"
      ]
    },
    {
      "id": "privacy-forwarder",
      "scope": "all",
      "reason": "Purchase freight forwarders stay private. Customer delivery and Japan air freight stay.",
      "patterns": [
        "freight\\s+forwarders?",
        "\\bforwarders?\\b",
        "freight\\s+agents?",
        "貨代",
        "貨運代理",
        "貨運公司"
      ]
    },
    {
      "id": "privacy-supplier-ship",
      "scope": "all",
      "reason": "Inbound supplier shipping stays private.",
      "patterns": [
        "supplier\\s+shipping",
        "shipped\\s+from\\s+(?:the\\s+|our\\s+)?suppliers?",
        "shipping\\s+from\\s+(?:the\\s+|our\\s+)?suppliers?",
        "freight\\s+from\\s+(?:the\\s+|our\\s+)?suppliers?",
        "供應商出貨",
        "供應商付運",
        "由供應商(?:出貨|付運|運送)"
      ]
    },
    {
      "id": "privacy-purchase-place",
      "scope": "all",
      "reason": "Where and when we bought a piece stays private. Made in / 日本製造 stays.",
      "patterns": [
        "\\b(?:bought|purchased|sourced)\\s+in\\s+[A-Za-z]+(?:\\s+[A-Za-z]+)?\\b",
        "\\bpurchase\\s+dates?\\b",
        "\\b(?:bought|purchased)\\s+on\\b(?:\\W+\\w+){0,8}\\W+(?:19|20)\\d{2}\\b",
        "(?:購|買|入貨|採購)於\\s*[\\u4e00-\\u9fff]{2,8}",
        "在[\\u4e00-\\u9fff]{2,8}(?:購入|買入)",
        "入貨日期",
        "進貨日期",
        "採購日期",
        "(?:19|20)\\d{2}\\s*年\\s*(?:入貨|進貨|採購)"
      ]
    },
    {
      "id": "privacy-wholesale",
      "scope": "all",
      "reason": "Wholesale as a purchase source stays private. A design-category phrase such as wholesale lighting stays.",
      "patterns": [
        "\\bwholesale\\s+from\\b",
        "\\bat\\s+wholesale\\b(?!\\s+lighting\\b)",
        "批發自",
        "批發價入"
      ]
    },
    {
      "id": "privacy-named-supplier",
      "scope": "all",
      "reason": "Named internal suppliers stay off public pages. Add another name to names. Do not add bare MoMA.",
      "names": [
        "Lamp Twist"
      ]
    },
    {
      "id": "review-label",
      "scope": "all",
      "reason": "Internal review labels never ship. Current line and 現時這句 fail anywhere. Draft, Option, and New line fail only as a short label or inside announce-label.",
      "patterns": [
        "\\bannounce-label\\b",
        "\\bCurrent line\\b",
        "現時這句",
        ">\\s*Draft\\s*<",
        ">\\s*Option\\s*<",
        ">\\s*New line\\s*<"
      ]
    },
    {
      "id": "thursday-locked-drop",
      "scope": "all",
      "reason": "Drop day is set each week (25 Nov 2026), not locked to Thursday. patterns are standing labels and fail everywhere, including a Thursday week. week_patterns may name this Thursday only on allow_paths and allow_wheres, and only when every homepageDrop newFrom (or dropDate, if newFrom is empty) is a Thursday. The announce bar is a shared template, so a Thursday drop line there still fails. shared_paths are shared strings, not that week's homepage copy.",
      "allow": "homepage-week-is-thursday",
      "allow_paths": [
        "index.html",
        "zh/index.html"
      ],
      "allow_wheres": [
        "zh/index.html"
      ],
      "shared_paths": [
        "assets/js/strings.js"
      ],
      "patterns": [
        "fresh\\s+thursday",
        "every\\s+thursday",
        "\\bthursdays\\b",
        "逢星期四",
        "逢[週周]四",
        "每[週周]四",
        "每星期四"
      ],
      "week_patterns": [
        "\\bthis thursday\\b",
        "\\bthursday(?:'s|’s)?\\s+drop\\b",
        "\\bdrop\\b.{0,40}\\bthursday\\b",
        "星期四上新",
        "上新.{0,16}星期四",
        "[週周]四上新",
        "本[週周]四",
        "本[週周]星期四",
        "今個星期四",
        "今個[週周]四"
      ]
    }
  ]
}
```
