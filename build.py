#!/usr/bin/env python3
"""Build the concept-map site from template.html, data/, i18n/ and meta/.

Usage:  python build.py            # every map, index.html and graph.html
        python build.py falcon     # just one map (cross-map links still use every map)
        python build.py --pages    # relative links between pages, for GitHub Pages

Inputs (stdlib only, nothing to install):
  data/<id>.json        English content of one map: the single source of truth
  i18n/tr/<id>.json     Turkish text for the same map, matched by position
  meta/interview.json   one interview question per module, [english, turkish]
  meta/order.json       order of the cards on the index (missing ids go last)
  assets/               shared CSS/JS for maps, the index and the graph page

Cross-map links ("Related on other maps") and the graph layout are computed
here from the data, so a new map is linked to the others automatically.
"""
import collections
import html
import json
import math
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).parent
TEMPLATE = (ROOT / "template.html").read_text(encoding="utf-8")
ASSETS = ROOT / "assets"
DATA_DIR = ROOT / "data"
TR_DIR = ROOT / "i18n" / "tr"
META_DIR = ROOT / "meta"
OUT_DIR = ROOT / "dist"

PAGES = "--pages" in sys.argv
INDEX_URL = "index.html"
if not PAGES and (ROOT / "index-url.txt").exists():
    INDEX_URL = (ROOT / "index-url.txt").read_text().strip() or INDEX_URL
GRAPH_URL = "graph.html"

TAG_RE = re.compile(r"<[A-Za-z/!?]")


def asset(name):
    return (ASSETS / name).read_text(encoding="utf-8")


def script_json(obj, **kw):
    """JSON that is safe inside a <script> element."""
    return json.dumps(obj, ensure_ascii=False, **kw).replace("</", "<\\/")


def check_no_tags(obj, where):
    """Turkish text and interview questions are shown as text; refuse anything that looks like markup."""
    if isinstance(obj, str):
        if TAG_RE.search(obj):
            sys.exit(f"{where}: text looks like an HTML tag, write it without '<': {obj[:80]}")
    elif isinstance(obj, dict):
        for v in obj.values():
            check_no_tags(v, where)
    elif isinstance(obj, list):
        for v in obj:
            check_no_tags(v, where)


# ---------------------------------------------------------------- loading

def load_maps():
    order = json.loads((META_DIR / "order.json").read_text(encoding="utf-8"))
    interview = json.loads((META_DIR / "interview.json").read_text(encoding="utf-8"))
    paths = {p.stem: p for p in DATA_DIR.glob("*.json")}
    ids = [i for i in order if i in paths] + sorted(set(paths) - set(order))
    maps = []
    for i in ids:
        cfg = json.loads(paths[i].read_text(encoding="utf-8"))
        if cfg["id"] != i:
            sys.exit(f"data/{i}.json: id is {cfg['id']!r}, expected {i!r}")
        trp = TR_DIR / f"{i}.json"
        tr = json.loads(trp.read_text(encoding="utf-8")) if trp.exists() else {"modules": []}
        check_no_tags(tr, f"i18n/tr/{i}.json")
        iq = interview.get(i, [])
        check_no_tags(iq, f"meta/interview.json[{i}]")
        if trp.exists() and len(tr["modules"]) != len(cfg["modules"]):
            sys.exit(f"i18n/tr/{i}.json has {len(tr['modules'])} modules, data has {len(cfg['modules'])}")
        if not trp.exists():
            print(f"note: no Turkish text for {i}, the TR switch shows English")
        if iq and len(iq) != len(cfg["modules"]):
            sys.exit(f"meta/interview.json[{i}] has {len(iq)} questions for {len(cfg['modules'])} modules")
        maps.append({"cfg": cfg, "tr": tr, "iq": iq})
    return maps


def map_href(cfg):
    if PAGES:
        return f"{cfg['id']}-map.html"
    return cfg.get("url") or f"{cfg['id']}-map.html"


def atlas_entry(m):
    """Both languages side by side: the shape the index, the graph and the links use."""
    cfg, tr = m["cfg"], m["tr"]
    tmods = tr.get("modules", [])
    mods = []
    for k, md in enumerate(cfg["modules"]):
        tm = tmods[k] if k < len(tmods) else {}
        tch = tm.get("children", [])
        kids = []
        for j, c in enumerate(md["children"]):
            tc = tch[j] if j < len(tch) else {}
            kids.append({"t": [c["title"], tc.get("title") or c["title"]],
                         "d": [c["desc"], tc.get("desc") or c["desc"]]})
        mods.append({"tag": md.get("tag", f"M{k + 1}"),
                     "t": [md["title"], tm.get("title") or md["title"]],
                     "d": [md["desc"], tm.get("desc") or md["desc"]], "c": kids})
    name = cfg.get("name") or cfg["rootTitle"]
    return {"id": cfg["id"], "url": map_href(cfg), "accent": cfg["accent"], "emoji": cfg["emoji"],
            "t": [name, tr.get("name") or tr.get("rootTitle") or name], "m": mods}


# ---------------------------------------------------------------- cross-map links

STOP = set("""basics tools reporting metrics tuning testing response prevention preparation detection analysis containment
recovery overview workflow triage persistence execution impact exfiltration enrichment sources platforms types methodology
scanning exploitation post-exploitation timestamps snapshots alternatives scoring schedules branches inputs outputs
start small hashes strings sections resources injection cases tasks observables segmentation certificates kerberos ntlm
dns http https type 1 type 2 extension log operational application applications users groups system defense data timing
collection modules install processes metadata block image header""".split()) | {"Type 1", "Type 2", "Type 3", "Type 10"}
# Titles that name a role inside a module rather than a subject ("Strength", "How it works").
STOP_PHRASES = {"sees", "acts", "blind to", "good at", "how it works", "strength", "strengths", "weakness",
                "weaknesses", "trade-offs", "examples", "in falcon", "what it includes", "where it falls short",
                "threats it stops", "what it does not say", "who assigns it", "purpose", "direction", "key",
                "output size", "used together", "typical use", "the flow", "ports", "in the siem", "in logs",
                "anatomy", "what is virtualized", "what runs underneath", "what a vip is", "who may reach it",
                "what to watch", "logs to collect", "forensics", "hardening", "why it matters to a soc",
                "the weakness", "compute one", "the answer", "the lead-up", "scope", "escalate", "isolate",
                "advanced", "persistent", "motivation", "user", "web", "test", "alternatives", "host", "file", "infrastructure", "exploit"}


def phrases(title):
    t = re.sub(r"\(.*?\)", lambda mt: " / " + mt.group(0)[1:-1] + " / ", title)
    out = []
    t = t.replace("ATT&CK", "ATT\uff06CK")  # keep the framework's name in one piece
    for p in re.split(r"\s*(?:/|&|,|\bvs\b|\band\b|→|·|:)\s*", t):
        p = re.sub(r"^\d+\.\s*", "", p.strip(" .-")).replace("\uff06", "&")
        if len(p) < 3 or p.lower() in STOP or p in STOP or p.lower() in STOP_PHRASES:
            continue
        if not re.search(r"[A-Z0-9]", p) and len(p.split()) < 2:
            continue
        out.append(p)
    return out


def phrase_re(p):
    flags = re.I if len(p) > 5 and not p.isupper() else 0
    return re.compile(r"(?<![A-Za-z0-9])" + re.escape(p) + r"(?![A-Za-z0-9])", flags)


def related(atlas, per_concept=4, max_df=14):
    """Link concepts on different maps whose titles share a distinctive phrase."""
    nodes = []
    for mi, a in enumerate(atlas):
        for i, md in enumerate(a["m"]):
            for j, c in enumerate(md["c"]):
                nodes.append((mi, i, j, c["t"][0], c["d"][0]))
    ph = collections.defaultdict(set)
    for k, n in enumerate(nodes):
        for p in phrases(n[3]):
            ph[p].add(k)
    alltext = " ".join(n[4] for n in nodes)
    cache = {}

    def distinctive(p):
        if p not in cache:
            v = bool(re.search(r"[A-Z].*[A-Z]|\d", p))
            if not v and " " not in p:
                for mt in re.finditer(r"(?<![A-Za-z0-9])" + re.escape(p) + r"(?![A-Za-z0-9])", alltext):
                    pre = alltext[max(0, mt.start() - 2):mt.start()]
                    if mt.start() > 1 and not re.match(r"[.!?:]\s", pre):
                        v = True
                        break
            cache[p] = v
        return cache[p]

    links = collections.defaultdict(dict)
    for p, srcs in ph.items():
        r = phrase_re(p)
        hit_t = [k for k, n in enumerate(nodes) if r.search(n[3])]
        hit_d = [k for k, n in enumerate(nodes) if r.search(n[4])]
        if len(set(hit_t) | set(hit_d)) > max_df:
            continue
        dist = distinctive(p)
        for k in srcs:
            n = nodes[k]
            base = re.sub(r"\s*\(.*?\)", "", n[3])
            cands = []
            if dist or " " in p:
                cands += [(k2, 3) for k2 in hit_t]
            if dist and len(p) >= 0.6 * len(base):
                cands += [(k2, 1) for k2 in hit_d]
            for k2, s in cands:
                if nodes[k2][0] == n[0]:
                    continue
                if links[k].get(k2, 0) < s:
                    links[k][k2] = s
                if links[k2].get(k, 0) < s:
                    links[k2][k] = s
    rel = {}
    for k, d in links.items():
        picked, seen = [], set()
        for k2, s in sorted(d.items(), key=lambda kv: (-kv[1], kv[0])):
            if nodes[k2][0] in seen:
                continue
            picked.append(k2)
            seen.add(nodes[k2][0])
            if len(picked) == per_concept:
                break
        rel[k] = picked
    return [n[:3] for n in nodes], rel


# ---------------------------------------------------------------- pages

def build_map(m, atlas, mi, nodes, rel):
    cfg = m["cfg"]
    e = html.escape
    rel_out = {}
    for k, v in rel.items():
        n = nodes[k]
        if n[0] != mi:
            continue
        lst = []
        for x in v:
            o = nodes[x]
            b = atlas[o[0]]
            c = b["m"][o[1]]["c"][o[2]]
            lst.append([f"{b['url']}#k{o[1]}-{o[2]}", b["emoji"], b["t"][0], b["t"][1], c["t"][0], c["t"][1]])
        rel_out[f"{n[1]}-{n[2]}"] = lst
    extra = {"id": cfg["id"], "index": INDEX_URL, "graph": GRAPH_URL, "iq": m["iq"], "rel": rel_out}
    backlink = f'<a class="back-link" href="{e(INDEX_URL)}">← all maps</a>'
    page = (
        TEMPLATE
        .replace("__TITLE__", e(cfg["title"]))
        .replace("__META__", e(cfg.get("meta") or cfg["subtitle"]))
        .replace("__H1__", e(cfg.get("h1") or f"{cfg['emoji']} {cfg['slug']} --map"))
        .replace("__SUBTITLE__", e(cfg["subtitle"]))
        .replace("__ACCENT_DIM__", cfg["accentDim"])
        .replace("__ACCENT__", cfg["accent"])
        .replace("__ROOT_FILL__", cfg.get("rootFill", "#1c1216"))
        .replace("__OPEN_FILL__", cfg.get("openFill", "#1a1418"))
        .replace("__BACKLINK__", backlink)
        .replace("__DATA_JSON__", script_json({k: v for k, v in cfg.items() if k != "url"}, indent=2))
    )
    assert page.count("</head>") == 1 and page.count("</body>") == 1
    head = asset("map-head.html") + asset("map-extra.css") + "</head>"
    body = ('<script id="map-tr" type="application/json">' + script_json(m["tr"]) + "</script>\n"
            "<script>\n" + asset("map-ctrl.js") + "</script>\n"
            '<script id="map-extra" type="application/json">' + script_json(extra) + "</script>\n"
            "<script>\n" + asset("map-extra.js") + "</script>\n</body>")
    page = page.replace("</head>", head).replace("</body>", body)
    out = OUT_DIR / f"{cfg['id']}-map.html"
    out.write_text(page, encoding="utf-8")
    return out, len(rel_out)


def cut(s, n=130):
    return s if len(s) <= n else s[:n].rsplit(" ", 1)[0] + "…"


def build_index(atlas):
    e = html.escape
    rows, small, total = [], [], 0
    for a in atlas:
        nm, nc = len(a["m"]), sum(len(x["c"]) for x in a["m"])
        total += nc
        rows.append(f'''    <a class="card" href="{e(a['url'])}" target="_top" style="--c:{a['accent']}" data-id="{e(a['id'])}" data-total="{nc}">
      <span class="tile" aria-hidden="true">{a['emoji']}</span>
      <span class="card-body">
        <span class="card-title" data-en="{e(a['t'][0])}" data-tr="{e(a['t'][1])}">{e(a['t'][0])}</span>
        <span class="card-sub" data-en="{nm} modules · {nc} concepts" data-tr="{nm} modül · {nc} kavram">{nm} modules · {nc} concepts</span>
        <span class="pbar"><i></i></span>
      </span>
      <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>
    </a>''')
        small.append({"u": a["url"], "e": a["emoji"], "t": a["t"],
                      "m": [[md["t"][0], md["t"][1],
                             [[k["t"][0], k["t"][1], cut(k["d"][0]), cut(k["d"][1])] for k in md["c"]]]
                            for md in a["m"]]})
    page = (asset("index.html")
            .replace("%%CARDS%%", "\n".join(rows))
            .replace("%%N%%", str(len(atlas)))
            .replace("%%C%%", str(total))
            .replace("%%GRAPH%%", GRAPH_URL)
            .replace("%%ATLAS%%", script_json(small, separators=(",", ":"))))
    out = OUT_DIR / "index.html"
    out.write_text(page, encoding="utf-8")
    return out, total


def graph_layout(atlas, nodes, rel):
    """Map clusters placed by a small force layout, modules on a ring, concepts fanned outward."""
    M = len(atlas)
    cross = set()
    for a, bs in rel.items():
        for b in bs:
            if a != b:
                cross.add((min(a, b), max(a, b)))
    cross = sorted(cross)
    W = [[0] * M for _ in range(M)]
    for u, v in cross:
        a, b = nodes[u][0], nodes[v][0]
        if a != b:
            W[a][b] += 1
            W[b][a] += 1
    nmods = [len(a["m"]) for a in atlas]
    RM = [max(150, nm * 112 / (2 * math.pi)) for nm in nmods]
    R = [r + 90 for r in RM]
    order, left = [0], set(range(1, M))
    while left:
        last = order[-1]
        nxt = max(left, key=lambda b: (W[last][b], -b))
        order.append(nxt)
        left.remove(nxt)
    P = [None] * M
    Rc = sum(2 * r + 70 for r in R) / (2 * math.pi)
    for k, mi in enumerate(order):
        ang = 2 * math.pi * k / M
        P[mi] = [Rc * math.cos(ang), Rc * math.sin(ang)]
    for it in range(3000):
        F = [[0.0, 0.0] for _ in range(M)]
        for a in range(M):
            for b in range(a + 1, M):
                dx, dy = P[b][0] - P[a][0], P[b][1] - P[a][1]
                d = math.hypot(dx, dy) or 1e-3
                ux, uy = dx / d, dy / d
                need = R[a] + R[b] + 70
                f = 0.0
                if d < need:
                    f -= (need - d) * 0.5
                if d > need:
                    f += W[a][b] * 0.004 * (d - need)
                f -= 0.02 * need * need / (d * d) * 20 / (1 + it / 300)
                F[a][0] += f * ux
                F[a][1] += f * uy
                F[b][0] -= f * ux
                F[b][1] -= f * uy
        for a in range(M):
            F[a][0] -= P[a][0] * 0.0015
            F[a][1] -= P[a][1] * 0.0015
            P[a][0] += max(-40, min(40, F[a][0] * 0.5))
            P[a][1] += max(-40, min(40, F[a][1] * 0.5))
    for _ in range(400):
        moved = False
        for a in range(M):
            for b in range(a + 1, M):
                dx, dy = P[b][0] - P[a][0], P[b][1] - P[a][1]
                d = math.hypot(dx, dy) or 1e-3
                need = R[a] + R[b] + 50
                if d < need:
                    s = (need - d) / 2 / d
                    P[a][0] -= dx * s
                    P[a][1] -= dy * s
                    P[b][0] += dx * s
                    P[b][1] += dy * s
                    moved = True
        if not moved:
            break
    cx = sum(p[0] for p in P) / M
    cy = sum(p[1] for p in P) / M
    for p in P:
        p[0] -= cx
        p[1] -= cy
    targets = collections.defaultdict(list)
    for u, v in cross:
        for s, t in ((u, v), (v, u)):
            if nodes[s][0] != nodes[t][0]:
                targets[(nodes[s][0], nodes[s][1])].append(nodes[t][0])
    modpos = {}
    for mi in range(M):
        nm, best = nmods[mi], None
        for r in range(48):
            th0 = 2 * math.pi * r / 48
            cost, pos = 0, []
            for i in range(nm):
                ang = th0 + 2 * math.pi * i / nm
                x, y = P[mi][0] + RM[mi] * math.cos(ang), P[mi][1] + RM[mi] * math.sin(ang)
                pos.append((x, y, ang))
                for t in targets.get((mi, i), []):
                    cost += math.hypot(x - P[t][0], y - P[t][1])
            if best is None or cost < best[0]:
                best = (cost, pos)
        for i, p in enumerate(best[1]):
            modpos[(mi, i)] = p
    r1 = lambda v: round(v, 1)
    maps, mods, cons = [], [], []
    for mi, a in enumerate(atlas):
        maps.append({"e": a["emoji"], "t": a["t"], "c": a["accent"], "u": a["url"], "id": a["id"],
                     "x": r1(P[mi][0]), "y": r1(P[mi][1]), "r": round(R[mi])})
        for i, md in enumerate(a["m"]):
            x, y, ang = modpos[(mi, i)]
            mods.append([mi, md["tag"], md["t"][0], md["t"][1], md["d"][0], md["d"][1], r1(x), r1(y)])
            cs = md["c"]
            nc = len(cs)
            rr = max(56, nc * 11)
            span = min(math.radians(210), math.radians(38) * max(1, nc - 1))
            for j, c in enumerate(cs):
                aa = ang if nc == 1 else ang - span / 2 + span * j / (nc - 1)
                cons.append([mi, len(mods) - 1, j, c["t"][0], c["t"][1], c["d"][0], c["d"][1],
                             r1(x + rr * math.cos(aa)), r1(y + rr * math.sin(aa))])
    assert len(cons) == len(nodes)
    return {"index": INDEX_URL, "maps": maps, "mods": mods, "cons": cons, "x": [list(p) for p in cross]}


def build_graph(atlas, nodes, rel):
    data = graph_layout(atlas, nodes, rel)
    page = (asset("graph.html")
            .replace("%%N%%", str(len(atlas)))
            .replace("%%INDEX%%", INDEX_URL)
            .replace("%%DATA%%", script_json(data, separators=(",", ":")))
            .replace("%%JS%%", asset("graph.js")))
    out = OUT_DIR / "graph.html"
    out.write_text(page, encoding="utf-8")
    return out, len(data["x"])


if __name__ == "__main__":
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    targets = [a for a in sys.argv[1:] if not a.startswith("--")]
    maps = load_maps()
    atlas = [atlas_entry(m) for m in maps]
    nodes, rel = related(atlas)
    for mi, m in enumerate(maps):
        if targets and m["cfg"]["id"] not in targets:
            continue
        out, n = build_map(m, atlas, mi, nodes, rel)
        print("built", out, f"({n} concepts with links)")
    if not targets:
        out, total = build_index(atlas)
        print("built", out, f"({len(atlas)} maps, {total} concepts)")
        out, nx = build_graph(atlas, nodes, rel)
        print("built", out, f"({nx} cross-map links)")
