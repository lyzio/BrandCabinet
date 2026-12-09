# Temaformat

Ett tema skrivs som JSON, på samma sätt som `/api/teman/T-0001`. Läs in det under **Admin → Importera tema från text**.

```json
{
  "name": "Ljust",
  "description": "Ljust läge",
  "usageRule": "Accentfärgen bara på knappar",
  "scaleMode": "both",
  "colors": [
    { "role": "primary", "hex": "#A3195B" },
    { "role": "primaryAccent", "hex": "#016C5D" },
    { "role": "secondary", "hex": "#AA1B17" },
    { "role": "secondaryAccent", "hex": "#016975" },
    { "role": "background", "hex": "#FDF2F5" },
    { "role": "text", "hex": "#3B091F" },
    { "role": null, "label": "Länkar", "hex": "#005F73" }
  ],
  "fonts": [
    { "role": "heading", "name": "Inter", "url": "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-700-normal.woff2" },
    { "role": "body", "name": "Inter", "url": "https://cdn.jsdelivr.net/fontsource/fonts/inter@latest/latin-400-normal.woff2" }
  ],
  "icons": [
    { "name": "Lucide", "url": "https://lucide.dev" }
  ]
}
```

| Fält | Krav |
| --- | --- |
| `name` | Obligatoriskt |
| `description`, `usageRule` | Valfria |
| `scaleMode` | `both` (förval), `lighter` eller `darker` |
| `colors[].role` | `primary`, `primaryAccent`, `secondary`, `secondaryAccent`, `background`, `text` eller `null` |
| `colors[].hex` | `#RRGGBB` |
| `fonts[].role` | `heading`, `body` eller `null` |
| `fonts[].name` | Obligatoriskt för varje font, `url` är valfri |
| `icons[]` | `name` och `url` |
| `label` | Obligatoriskt när `role` är `null` |

Fälten `id`, `group` och `scale` från exporten ignoreras vid import.
Instruktionen att ge en LLM finns på sajten under `/format`.
