#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
QA Check 3 — proper-noun English annotation (deterministic, idempotent).

Scans the CHINESE segment (before the standalone `===EN===` line) of each
given article markdown file. For every entry in data/glossary.json (cn -> en),
if the Chinese word appears and its FIRST occurrence is NOT already followed by
an English gloss, insert `（en）` right after the word's first occurrence.

Idempotent rules:
  * Skip a term if its first occurrence is immediately followed by `（`/`(` —
    the author already provided a disambiguation (even if Chinese-only, to
    avoid producing `（A）（B）` double parentheses).
  * Skip a term if its first occurrence is immediately followed (after an
    optional single space) by a Latin word — i.e. citation style such as
    `联合早报 Lianhe Zaobao` already carries English inline.
  * Protect existing parenthetical spans and inserted spans so shorter
    glossary substrings (e.g. 印尼 inside 印度尼西亚) are not double-annotated.

Usage:
  python3 qa_proper_noun.py            # dry run, prints planned diffs
  python3 qa_proper_noun.py --apply    # writes changes back to the .md files
"""
import json
import re
import sys
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

LATIN = re.compile(r"[A-Za-z]")
PAREN = re.compile(r"[（(][^（）()]*[）)]")

# Longer Chinese proper nouns that contain a glossary term as a prefix. We must
# NOT fragment these by inserting a gloss inside them (e.g. 北京 -> 北京（Beijing）
# 语言大学出版社 would break the publisher name). Matches that fall inside any of
# these compounds are skipped.
COMPOUND_PROTECT = [
    "北京语言大学出版社",
    "北京语言大学",
    # Suffix containment: the glossary term is a *tail* of a longer proper noun
    # and must NOT be fragmented. e.g. 马尼拉 inside 大马尼拉 (Metro Manila).
    "大马尼拉",
    # Prefix containment: city name followed by a facility modifier; the city is
    # only glossed when it stands alone, not inside "吉隆坡机场" etc.
    "吉隆坡机场",
    "吉隆坡国际机场",
    # Cross-boundary false match: 南海 inside "海南海口" (the 南 of 海南 +
    # the 海 of 海口). Without this guard the gloss lands mid place-name.
    "海南海口",
    # Prefix containment: 雅加达 inside the newspaper title 雅加达环球报
    # (The Jakarta Globe). Glossing the city inside the masthead produces
    # "雅加达（Jakarta）环球报", which is not a valid publication name.
    "雅加达环球报",
    # Prefix containment: 泰国 inside the gulf name 泰国湾 (Gulf of Thailand).
    # Without this guard the gloss lands inside the sea name:
    # "泰国（Thailand）湾", which is not a valid toponym.
    "泰国湾",
    # Suffix containment: 泰国 inside the diaspora enclave name 小泰国
    # ("Little Thailand", e.g. New York's Little Thailand). Glossing the
    # country mid-enclave produces "小泰国（Thailand）社区", which splits a
    # proper community name; the country is glossed at its next standalone
    # occurrence instead. Seen in the 2026-12-11 SCMP diaspora article.
    "小泰国",
    # Prefix containment: 东盟 inside the official centre name
    # 中国—东盟国家人工智能应用合作中心. Fragmenting it produces
    # "中国—东盟（ASEAN）国家人工智能应用合作中心"; the centre should be
    # glossed as a whole in further-reading, not split mid-name.
    "中国—东盟国家人工智能应用合作中心",
    # Prefix containment: 印尼 inside the currency name 印尼盾 (Indonesian
    # rupiah). Glossing the country inside the currency produces
    # "印尼（Indonesia）盾", which is wrong; a historical article already
    # carries this bug. Skip all currency occurrences and gloss 印尼 where
    # it stands for the country (e.g. 印尼人).
    "印尼盾",
    # Prefix containment: 北京 inside the company name 北京石油化工工程有限公司
    # (Beijing Petrochemical Engineering). Glossing the city mid-name produces
    # "北京（Beijing）石油化工工程有限公司", which fragments the legal entity.
    "北京石油化工工程有限公司",
    # Prefix containment: 马尼拉 inside the bay name 马尼拉湾 (Manila Bay).
    # Glossing the city mid-toponym produces "马尼拉（Manila）湾", which is
    # not a valid place name. Seen in the 2026-11-30 Pamarawan article.
    "马尼拉湾",
    # Infix containment: 东南亚 inside the institute name 尤索夫伊萨东南亚研究院
    # (ISEAS–Yusof Ishak Institute). Seen in the 2026-11-30 Myanmar article.
    "尤索夫伊萨东南亚研究院",
    # Infix containment: 纳土纳 inside the sea name 北纳土纳海域 (North Natuna
    # Sea). Glossing the island group mid-toponym produces
    # "北纳土纳（Natuna）海域", which fragments the full sea name; the whole
    # toponym should be treated as one unit. Seen in the 2026-12-05 Danantara
    # article.
    "北纳土纳海域",
    # Prefix containment: 印尼 / 泰国 inside AirAsia subsidiary brand names
    # (Indonesia AirAsia / Thai AirAsia / Thai AirAsia X). The English segment
    # treats these as whole brand names; glossing the country mid-brand produces
    # "印尼（Indonesia）亚航", which is not a valid brand rendering. Seen in the
    # 2026-12-05 AirAsia carbon-surcharge article.
    "印尼亚航",
    "泰国亚航",
    "泰国亚航长程",
    # Prefix containment: 东盟 inside the official forum name 东盟—印太论坛
    # (ASEAN–Indo-Pacific Forum). Glossing only the first component produces
    # "东盟（ASEAN）—印太论坛", which fragments the event title. Seen in the
    # 2026-12-06 SCMP–Kadin article.
    "东盟—印太论坛",
    # Prefix containment: 印度尼西亚 inside the university name 印度尼西亚大学
    # (University of Indonesia). Glossing the country mid-name produces
    # "印度尼西亚（Indonesia）大学", which fragments the institution. Skip there;
    # the country is glossed once via 印尼 in the title. Seen in the 2026-12-09
    # Indonesia wildfire-damage article.
    "印度尼西亚大学",
    # Cross-boundary false match: 中东 inside "中东南亚" — the 中 of 中美科技竞争
    # / 发展中 + 东南亚. Without this guard the gloss lands mid-phrase as
    # "中东（the Middle East）亚", which is factually wrong. Seen in the
    # 2026-12-10 Malaysia AI-optionality and ADB-outlook articles.
    "中东南亚",
    # Institution names: glossing the country/city component mid-name produces
    # a broken entity (cf. 印度尼西亚大学). Seen in the 2026-12-10 batch.
    "东盟与中日韩宏观经济研究办公室",
    "马来西亚国家银行",
    "吉隆坡大学",
    # Prefix containment: 印尼 inside the university name 印尼安达拉斯大学
    # (Andalas University, Indonesia). Glossing the country mid-name produces
    # "印尼（Indonesia）安达拉斯大学", which fragments the institution. Skip
    # there; the whole university should be rendered in further-reading or by
    # the author if needed. Seen in the 2026-12-12 China–Vietnam smart-border
    # article.
    "印尼安达拉斯大学",
    # Infix containment: 东南亚 inside the Brookings programme name
    # 李光耀东南亚研究协会 (Lee Kuan Yew Southeast Asia Programme).
    # Glossing the region mid-name produces "李光耀东南亚（Southeast Asia）研究协会",
    # which fragments the institution. The topic-reference line is skipped
    # separately, so no standalone 东南亚 remains in that article. Seen in the
    # 2026-12-13 Vietnam–US G20 trade-deal article.
    "李光耀东南亚研究协会",
    # Suffix containment: 东南亚 inside the nickname 东南亚底特律 ("Detroit of
    # Southeast Asia"), an epithet for Thailand's auto industry. Glossing the
    # region mid-nickname produces "东南亚（Southeast Asia）底特律", splitting
    # the epithet. Seen in the 2026-12-15 Thai-auto Middle East FTA article.
    "东南亚底特律",
    # Prefix containment: 东盟 inside the full term 东盟与中日韩紧急大米储备
    # (ASEAN Plus Three Emergency Rice Reserve), which already carries its own
    # English gloss in further-reading. Glossing only the first component
    # produces "东盟（ASEAN）与中日韩紧急大米储备（ASEAN Plus Three…）", a
    # duplicate annotation. Skip so the whole term stays intact. Seen in the
    # 2026-12-15 Philippines Noche Buena price article.
    "东盟与中日韩紧急大米储备",
    # Infix containment: 中印尼 inside the institution name 中印尼人文交流研究中心
    # (China–Indonesia Humanistic Exchange Research Centre, CCNU). Glossing the
    # country pair mid-name produces "中印尼（China–Indonesia）人文交流研究中心",
    # fragmenting the institution. Seen in the 2026-12-15 Indonesia–US G20
    # memoranda article.
    "中印尼人文交流研究中心",
    # Prefix containment: 印度尼西亚 inside the scheme name 印度尼西亚全球公民身份
    # (Global Citizenship of Indonesia), which already carries its own English
    # gloss in the same sentence. Glossing the country mid-name produces
    # "印度尼西亚（Indonesia）全球公民身份（Global Citizenship of Indonesia）",
    # a duplicate annotation. Skip there; the country is glossed once via 印尼
    # at the title. Seen in the 2026-12-18 Indonesia dual-citizenship article.
    "印度尼西亚全球公民身份",
    # Prefix containment: 越南 inside the airline brand name 越南太阳富国航空
    # (Sun PhuQuoc Airways). Glossing the country mid-brand produces
    # "越南（Vietnam）太阳富国航空", which is not a valid airline rendering.
    # Skip there; the country is glossed at its next standalone occurrence
    # (e.g. 越南首家). Seen in the 2026-12-19 Sun PhuQuoc Airways Boeing article.
    "越南太阳富国航空",
    # Prefix containment: 吉隆坡 inside the neighbourhood phrase 吉隆坡旧古仔
    # (Kuchai Lama, Kuala Lumpur). Glossing the city mid-toponym produces
    # "吉隆坡（Kuala Lumpur）旧古仔", which fragments the locality; the city
    # is glossed at its next standalone occurrence ("从婆罗洲…到吉隆坡的上市连锁").
    # Seen in the 2026-12-23 KK Mart IPO article.
    "吉隆坡旧古仔",
    # Prefix containment: 马来西亚 inside the compound toponym 马来西亚沙巴州
    # (Sabah state, Malaysia). Glossing the country mid-phrase produces
    # "马来西亚（Malaysia）沙巴州", splitting a single state designation;
    # the country is glossed at its next standalone occurrence instead.
    # Seen in the 2026-12-25 Sabah sovereignty-claim article.
    "马来西亚沙巴州",
    # Suffix containment: 菲律宾 inside the mission name 中国驻菲律宾使馆
    # (Chinese Embassy in the Philippines). Glossing the country mid-name
    # produces "中国驻菲律宾（Philippines）使馆", fragmenting the institution;
    # the country is glossed at its next standalone occurrence instead.
    # Seen in the 2026-12-25 Brunei consular-advisory article.
    "中国驻菲律宾使馆",
    # Prefix containment: 马尼拉 inside the newspaper title 马尼拉公报
    # (Manila Bulletin). Glossing the city mid-masthead produces
    # "《马尼拉（Manila）公报》", which fragments the publication name.
    # Seen in the 2026-12-26 Philippines–Indonesia health-insurance article.
    "马尼拉公报",
    # Suffix containment: 泰国 inside the institution name 泰国央行
    # (Bank of Thailand). Glossing the country mid-name produces
    # "泰国（Thailand）央行", especially when the same sentence already
    # carries 泰国央行（Bank of Thailand）; skip there and gloss 泰国 at its
    # next standalone occurrence. Seen in the 2026-12-26 CP virtual-bank article.
    "泰国央行",
    # Infix containment: 南海 inside the museum name 中国（海南）南海博物馆
    # (China (Hainan) South China Sea Museum). Glossing the sea mid-name
    # produces "中国（海南）南海（South China Sea）博物馆", duplicating an
    # existing parenthetical inside the institution's title. Seen in the
    # 2026-12-26 Hainan diaspora winter-camp article.
    "中国（海南）南海博物馆",
    # Prefix containment: 马来西亚 inside the compound state designation
    # 马来西亚砂拉越州 (Sarawak state, Malaysia). Glossing the country mid-name
    # produces "马来西亚（Malaysia）砂拉越州", splitting a single state
    # designation (cf. 马来西亚沙巴州). The country is glossed at its next
    # standalone occurrence instead. Seen in the 2026-12-27 Sarawak
    # free-tertiary-education article.
    "马来西亚砂拉越州",
    # Prefix containment: 越南 inside the company shorthand 越南金龙
    # (Kim Long Motor of Vietnam), used in the title and body. Glossing the
    # country mid-name produces "越南（Vietnam）金龙", which is not a valid
    # company rendering (cf. 越南太阳富国航空). The country is glossed at its
    # next standalone occurrence ("越南商用车制造商"). Seen in the 2026-12-27
    # Kim Long–BYD Hue battery article.
    "越南金龙",
    # Cross-boundary false match: 越南 inside "跨越南中国海" (crossing the South
    # China Sea) — the 跨 of 跨越 + 越南中国海, where the intended toponym is
    # 南中国海 (South China Sea). Glossing it produces "跨越南（Vietnam）中国海",
    # which is factually wrong. Seen in the 2026-12-28 Jinan University
    # diaspora-archive article.
    "跨越南中国海",
    # Prefix containment: 北京 inside the Chinese joint-venture partner's full
    # legal name 北京铂宇天地科技发展有限公司 (Beijing Platinum World Technology
    # Development), which already carries its own English gloss in the same
    # sentence. Inserting 北京（Beijing） inside the company name would both
    # fragment the entity and duplicate "Beijing". Seen in the 2026-12-29 Laos
    # Houaphanh rare-earth spill article.
    "北京铂宇天地科技发展有限公司",
    "北京铂宇天地",
    # Full personal names: glossing the short glossary form (佐科 / 普拉博沃)
    # mid-name produces "佐科（Jokowi）·维多多" and
    # "普拉博沃（Prabowo Subianto）·苏比延多", splitting a single name.
    # The person is glossed at the next standalone occurrence instead.
    # Seen in the 2026-12-30 FPI-successor registration article.
    "佐科·维多多",
    "普拉博沃·苏比延多",
    # Institution / index names: glossing 雅加达 inside 雅加达证交所 or
    # 雅加达综合指数 fragments a single entity ("雅加达（Jakarta）证交所").
    # Seen in the 2026-12-30 PMK 95/2026 mining-revenue article.
    "雅加达证交所",
    "雅加达综合指数",
    # Prefix containment: 东盟 inside the permit name 东盟公共服务车辆准证
    # (ASEAN Public Service Vehicle Permit), which already carries its full
    # English rendering in parentheses. Glossing the bloc mid-name produces
    # "东盟（ASEAN）公共服务车辆准证（ASEAN Public Service Vehicle Permit）".
    # Seen in the 2027-01-01 Johor cross-border taxi article.
    "东盟公共服务车辆准证",
    # Prefix containment: 苏哈托 inside Chief Justice 苏哈托约 (Suhartoyo).
    # Inserting the glossary gloss for former president Suharto produces the
    # factually wrong "苏哈托（Suharto）约". Seen in the 2027-01-01 Indonesian
    # Constitutional Court land-acquisition article.
    "苏哈托约",
    # Prefix containment: 印度尼西亚 inside the newspaper title
    # 《印度尼西亚商报》 (Shangbao Indonesia). Glossing the country mid-masthead
    # produces "《印度尼西亚（Indonesia）商报》"; 印尼 is glossed at its
    # standalone title occurrence instead. Same 2027-01-01 article.
    "印度尼西亚商报",
    # Prefix containment: 雅加达 inside the university name
    # 雅加达穆罕默迪亚大学 (cf. Universitas Muhammadiyah Yogyakarta, which
    # the English actually names). Fragmenting the institution name is wrong;
    # the city is glossed at its next standalone occurrence ("雅加达智库").
    # Seen in the 2027-01-01 parliamentary-threshold article.
    "雅加达穆罕默迪亚大学",
    # Prefix containment: 中东 inside 中东欧 (Central and Eastern Europe).
    # Glossing produces the factually wrong "中东（the Middle East）欧".
    # Seen in the 2027-01-01 Guangdong online matchmaking article.
    "中东欧",
]


def split_segments(text):
    """Return (zh_segment, en_segment) split on a standalone `===EN===` line."""
    lines = text.split("\n")
    for i, ln in enumerate(lines):
        if ln.strip() == "===EN===":
            # zh = everything before the delimiter; en = everything after it
            # (the delimiter line itself is excluded so rejoin never duplicates it)
            return "\n".join(lines[:i]), "\n".join(lines[i + 1:])
    return text, ""


def line_contains(idx, zh, needle):
    """Return True if the line containing position idx contains needle
    (used to skip the `*话题参考：*` / `*Topic reference:*` citation line,
    whose source names are already bilingual and must not be re-glossed)."""
    ls = zh.rfind("\n", 0, idx) + 1
    le = zh.find("\n", idx)
    if le == -1:
        le = len(zh)
    return needle in zh[ls:le]


def annotate_zh(zh, glossary):
    entries = sorted(glossary.items(), key=lambda kv: len(kv[0]), reverse=True)
    # Protected spans (original coordinates): existing parentheticals.
    protected = [(m.start(), m.end()) for m in PAREN.finditer(zh)]
    insertions = []  # (pos, cn, en)

    for cn, en in entries:
        idx = zh.find(cn)
        while idx != -1:
            # Guard: "中印尼" (China–Indonesia) must not be matched as the tail
            # of "其中印尼" ("among which Indonesia"). Skip such false positives.
            if cn == "中印尼" and idx > 0 and zh[idx - 1] == "其":
                idx = zh.find(cn, idx + 1)
                continue
            overlap = any(
                p0 <= idx < p1
                or p0 < idx + len(cn) <= p1
                or (idx <= p0 and idx + len(cn) >= p1)
                for p0, p1 in protected
            )
            # Skip occurrences inside the topic-reference citation line.
            if not overlap and line_contains(idx, zh, "话题参考"):
                overlap = True
            # Skip a match that is part of a longer compound proper noun, whether
            # the glossary term is a *prefix* (e.g. 北京 inside 北京语言大学出版社)
            # or a *suffix* (e.g. 马尼拉 inside 大马尼拉). Fragmenting these would
            # corrupt the compound's reading. When matched, advance to the next
            # occurrence instead of abandoning the term entirely.
            _skip = False
            for comp in COMPOUND_PROTECT:
                if cn not in comp:
                    continue
                cpos = comp.index(cn)
                start = idx - cpos
                if start >= 0 and zh[start:start + len(comp)] == comp:
                    _skip = True
                    break
            if overlap or _skip:
                idx = zh.find(cn, idx + 1)
                continue
            break
        if idx == -1:
            continue
        after = zh[idx + len(cn):]
        # Already carries an English gloss. Allow ONLY a short closing-quote
        # gap (e.g. 》 or ") so a nearby gloss on a DIFFERENT term does not
        # suppress this term — e.g. 《日经亚洲》报道，国际法院（International
        # Court of Justice） must not be read as 日经亚洲 already glossed.
        # The former {0,12} window caused that false negative; tightened to
        # {0,3}, still idempotent for 《日经亚洲》(Nikkei Asia) style.
        if re.match(r"[^A-Za-z（）()]{0,3}[（(][^（）()]*[A-Za-z][^（）()]*[）)]", after):
            continue
        nxt = after[0] if after else ""
        # Already annotated with a parenthesis right after?
        if nxt in ("（", "("):
            # protect the whole paren span
            close = after.find("）")
            close2 = after.find(")")
            ends = [c for c in (close, close2) if c != -1]
            cend = (min(ends) + 1) if ends else 0
            protected.append((idx, idx + len(cn) + cend))
            continue
        # Citation style: optional space then a Latin word?
        m = re.match(r"\s*[A-Za-z]", after)
        if m:
            continue
        insertions.append((idx, cn, en))

    # Overlap guard: a shorter glossary term may start *inside* a longer one
    # (e.g. 印尼 inside 中印尼 in the same title). Without this, both get a
    # gloss and the output reads "中印尼（China–Indonesia）（Indonesia）".
    # Sort by position (longer first at the same position), keep the first
    # non-overlapping span, prune any later span that starts before it ends.
    insertions.sort(key=lambda t: (t[0], -len(t[1])))
    deduped = []
    covered_until = -1
    for ins_pos, ins_cn, ins_en in insertions:
        if ins_pos < covered_until:
            continue
        deduped.append((ins_pos, ins_cn, ins_en))
        covered_until = ins_pos + len(ins_cn)
    insertions = deduped

    insertions.sort(reverse=True)  # apply right-to-left to avoid drift
    out = zh
    applied = []
    for pos, cn, en in insertions:
        ins = pos + len(cn)
        # If the term is immediately followed by a closing bracket/quote,
        # place the gloss AFTER it so it is not trapped inside a title or
        # quotation span: 《日经亚洲》（Nikkei Asia） rather than
        # 《日经亚洲（Nikkei Asia）》, and 共建"一带一路"（Belt and Road
        # Initiative）倡议 rather than 共建"一带一路（Belt and Road
        # Initiative）"倡议. The latter was seen in the 2026-12-14 ECRL
        # article, where auto-generated copy uses ASCII straight quotes.
        # A book-title mark always wraps the preceding word, so step over it.
        # A straight/curly quote, however, may be an *opening* quote that begins
        # AFTER the term (e.g. 印尼"无限双重国籍"之争): skipping it would drop
        # the gloss inside the quoted phrase. Only step over a quote when the
        # word is itself wrapped by a matching pair (the char before the word
        # equals the opener) — e.g. 共建"一带一路"倡议 -> 共建"一带一路"（BRI）倡议.
        if ins < len(zh) and zh[ins] == "》":
            ins += 1
        elif ins < len(zh) and zh[ins] in ("」", "”", '"', "'"):
            opener = {"」": "「", "”": "“", '"': '"', "'": "'"}[zh[ins]]
            if pos > 0 and zh[pos - 1] == opener:
                ins += 1
        out = out[:ins] + f"（{en}）" + out[ins:]
        applied.append((cn, en, pos))
    return out, applied


def main():
    apply = "--apply" in sys.argv
    with open(os.path.join(ROOT, "data", "glossary.json"), encoding="utf-8") as f:
        glossary = json.load(f)

    slugs = sys.argv[1:] if not apply else [a for a in sys.argv[1:] if a != "--apply"]
    if not slugs:
        slugs = [
            "malaysia-opposition-pn-deregistered-2026",
            "malaysia-foreigners-scams-arrests-2026",
            "indonesia-stocks-msci-standalone-downgrade-2026",
            "qimen-ancha-tea-nanyang-revival-2026",
        ]

    total_changes = 0
    for slug in slugs:
        path = os.path.join(ROOT, "articles", f"{slug}.md")
        with open(path, encoding="utf-8") as f:
            text = f.read()
        zh, en = split_segments(text)
        new_zh, applied = annotate_zh(zh, glossary)
        if not applied:
            print(f"[{slug}] no changes")
            continue
        total_changes += len(applied)
        print(f"[{slug}] {len(applied)} insertion(s):")
        for cn, en_, pos in applied:
            snippet = zh[max(0, pos - 8):pos + len(cn) + 12]
            print(f"   + {cn} -> （{en_}）  around: …{snippet}…")
        if apply:
            new_text = new_zh + "\n===EN===\n" + en if en else new_zh
            with open(path, "w", encoding="utf-8") as f:
                f.write(new_text)
            print(f"   -> written")
    print(f"\nTOTAL insertions across files: {total_changes}")
    if not apply:
        print("(dry run — pass --apply to write)")


if __name__ == "__main__":
    main()
