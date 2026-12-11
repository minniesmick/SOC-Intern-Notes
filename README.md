# SOC Intern Notes

Interactive radial concept maps for SOC study notes, in English and Turkish.
Each map is a single self-contained HTML file generated from JSON data.

## Live site

GitHub Pages (rebuilt on every push to `main`): https://minniesmick.github.io/SOC-Intern-Notes/

- `index.html`: every map as a card, with search across all concepts and a progress bar per map.
- `graph.html`: every concept of every map in one zoomable graph, with the links between maps drawn in.
- `<id>-map.html`: one map per topic.

Claude artifacts:

| Map | Link |
|---|---|
| Index (all maps) | https://claude.ai/artifact/BB9LMJfKKgT6LLiXbnK46P |
| CrowdStrike Falcon | https://claude.ai/artifact/7vA3RB2wV2gWgyQ1VPX37i |
| Endpoint Security | https://claude.ai/artifact/LS7ZvmcA5diWVvcjNikk96 |
| OWASP Top 10 (2025) | https://claude.ai/artifact/Tsa7hjCaBo2a7S3cYRwxQo |
| Web App Vulnerabilities | https://claude.ai/artifact/YP4t8VjEhPQgV39qXskeoX |
| Containers & Kubernetes | https://claude.ai/artifact/BYYBdXZFUZzWRRCeSeVVBa |
| Cloud Fundamentals | https://claude.ai/artifact/UNVgA4BtiyqTfPtdH5Ly7V |
| Logging & SIEM | https://claude.ai/artifact/6jgWFMyt81S91iWX1xfAjc |

## What each map has

- **EN / TR switch** and **light / dark mode**, both remembered per browser.
- **Learned tracker**: mark concepts as learned; progress shows on the map, the index and the graph.
- **Quiz and flashcards** built from the map's own concepts.
- **Interview questions** per module, with a model answer.
- **Related concepts in other maps**, computed at build time from shared terms.
- **Deep links**: `#k<module>-<concept>` opens that concept, for example `windows-logs-map.html#k2-0`.

## Maps

| Map | TR | Modules | Concepts |
|---|---|---|---|
| 🌐 IP, DNS, Ports & Services | IP, DNS, Port ve Servisler | 11 | 62 |
| #️⃣ Hashing | Hashing | 7 | 42 |
| 🖥️ Virtualization | Sanallaştırma | 11 | 58 |
| ☁️ Cloud Architecture & Security | Cloud Mimarisi & Güvenliği | 10 | 41 |
| 📦 Containers & Kubernetes | Container'lar & Kubernetes | 10 | 43 |
| 🛡️ Endpoint Security | Endpoint Güvenliği | 11 | 29 |
| 🧩 Detection & Response Technologies | Tespit ve Müdahale Teknolojileri | 5 | 24 |
| 🦠 Malware & Detection | Malware ve Tespit | 13 | 60 |
| 🦅 CrowdStrike Falcon | CrowdStrike Falcon | 12 | 40 |
| 🎯 Falcon SOC Workflow | Falcon SOC İş Akışı | 10 | 47 |
| 📊 Logging & SIEM | Logging & SIEM | 14 | 71 |
| 🪟 Windows Logs & Sysmon | Windows Logları & Sysmon | 10 | 55 |
| 🐧 Linux Logs & Forensics | Linux Logları & Forensics | 10 | 50 |
| 🌐 Network Traffic Analysis | Ağ Trafiği Analizi | 10 | 50 |
| 🎯 MITRE ATT&CK | MITRE ATT&CK | 7 | 43 |
| 🧭 MITRE ATT&CK & Incident Response | MITRE ATT&CK & Olay Müdahalesi | 10 | 53 |
| 🛰️ Threat Intelligence | Tehdit İstihbaratı | 10 | 50 |
| 🧬 Detection Engineering | Detection Engineering | 10 | 54 |
| 🤖 SOAR & Playbooks | SOAR & Playbook'lar | 10 | 51 |
| 🎣 Phishing & Email Analysis | Phishing & E-posta Analizi | 10 | 53 |
| 🏰 Active Directory Attacks | Active Directory Saldırıları | 10 | 53 |
| 🦠 Malware Analysis Basics | Malware Analizine Giriş | 10 | 51 |
| 🔟 OWASP Top 10 : 2025 | OWASP Top 10 : 2025 | 10 | 42 |
| 🕷️ Web Application Vulnerabilities | Web Uygulama Zafiyetleri | 12 | 47 |
| 🔗 Software Supply Chain | Yazılım Tedarik Zinciri | 10 | 51 |
| 🗡️ Pentest Toolkit | Pentest Araç Seti | 10 | 50 |
| 🧪 Home Lab | Ev Laboratuvarı | 10 | 51 |

## Layout

```
SOC Intern Notes/
├── .github/workflows/pages.yml  # builds with --pages and deploys dist/ to GitHub Pages
├── template.html      # the map shell: layout, bubbles, panel, search
├── build.py           # generates every page from template + data (stdlib only)
├── index-url.txt      # published index URL, used for the backlink outside --pages
├── assets/            # shared by every page
│   ├── map-head.html, map-extra.css   # injected into each map's <head>
│   ├── map-ctrl.js, map-extra.js      # language/theme switch, quiz, progress, interview, related
│   ├── index.html                     # index page template
│   └── graph.html, graph.js           # graph page template and code
├── data/<id>.json     # English content, one file per map
├── i18n/tr/<id>.json  # Turkish content, same shape as the map's modules
└── meta/
    ├── order.json      # the order maps appear in on the index and graph
    └── interview.json  # interview questions per map and module, EN and TR
```

The single source of truth for content is `data/`, `i18n/` and `meta/`. Never
edit the generated HTML directly; regenerate it instead.

## Build

```powershell
python build.py                       # build every map + index + graph
python build.py falcon                # build just one map
python build.py --pages               # relative links, as deployed to GitHub Pages
```

Output goes to `dist/` (git-ignored). The build stops with a message if a
Turkish file or an interview question doesn't line up with its map.

## Adding a new map

1. Copy an existing file in `data/` and give it a new `id`, `slug` and `name`.
2. Fill in `rootTitle` / `rootDesc` and the `modules` array.
3. Add `i18n/tr/<id>.json` with the same number of modules and children, in the same order.
4. Add the id to `meta/order.json`, and questions for it to `meta/interview.json`.
5. Run `python build.py --pages` and open `dist/<id>-map.html`.

## Data format

```jsonc
{
  "id": "falcon",             // unique; also the localStorage namespace
  "slug": "falcon",           // shown in the header as "falcon --map"
  "name": "CrowdStrike Falcon", // name on the index card and in the graph
  "emoji": "🦅",
  "accent": "#e0333f",        // accent color
  "accentDim": "#4a1b20",     // dim variant, used for connector lines
  "rootFill": "#1c1216",      // optional: center bubble fill
  "openFill": "#1a1418",      // optional: fill of an open module
  "h1": "…",                  // optional: page heading, defaults to "<emoji> <slug> --map"
  "meta": "…",                // optional: page description, defaults to subtitle
  "title": "Falcon Concept Map",
  "subtitle": "…",
  "searchPlaceholder": "…",
  "rootLabel": "Falcon",      // text inside the center bubble — keep it short
  "rootTitle": "CrowdStrike Falcon",
  "rootDesc": "…",
  "url": "https://…",         // optional: published artifact, used outside --pages
  "modules": [
    {
      "id": "insight",        // unique within the map
      "tag": "M1",            // short badge shown in the detail panel
      "title": "Falcon Insight",
      "sub": "EDR / XDR",     // optional qualifier
      "desc": "…",
      "children": [
        { "title": "Detections", "desc": "…" }
      ]
    }
  ]
}
```

`i18n/tr/<id>.json` mirrors it by position:

```jsonc
{
  "name": "…", "title": "…", "subtitle": "…", "searchPlaceholder": "…",
  "rootLabel": "…", "rootTitle": "…", "rootDesc": "…",
  "modules": [
    { "title": "…", "sub": "…", "desc": "…",
      "children": [ { "title": "…", "desc": "…" } ] }
  ]
}
```

A missing `title` keeps the English one (useful for tool names). Panel text is
escaped, so write `[ip]` rather than `<ip>` in Turkish text.

## Conventions

- Keep `children` to roughly 6 per module. Past that the bubbles crowd; split
  the module in two instead (e.g. "Insight — Detection" / "Insight — Response").
- Keep `rootLabel` and module `title` short — they have to fit inside a circle.
- One map per topic. Don't merge topics into one large map; mobile performance
  and navigation both suffer.

## Behavior notes

- Multiple modules can be open at once; opening one does not close another.
- Leaf bubbles are draggable. Positions persist in `localStorage`, scoped per
  map id, per browser. The ↺ button clears them.
- Module and root bubbles are fixed by design — only leaves move.
- Search opens the matching module and dims everything else.
