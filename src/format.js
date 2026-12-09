// The written theme format, shown at /format and in FORMAT.md.
export const EXAMPLE = `{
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
}`;

export const PROMPT = `Skriv ett färg- och designtema som JSON enligt formatet nedan.

Regler:
- Svara bara med JSON, utan förklaringar.
- "name" är obligatoriskt. "scaleMode" är "both", "lighter" eller "darker".
- Fasta färgroller: primary, primaryAccent, secondary, secondaryAccent, background, text.
  Varje roll får förekomma högst en gång. Egna färger har "role": null och en "label".
- Fasta fontroller: heading, body. Egna fonter har "role": null och en "label".
- Färger skrivs som #RRGGBB. Länkar börjar med https://. Hitta inte på länkar: lämna "url" tom
  för fonter och utelämna ikoner som du inte är säker på.
- Texten ska ha minst 4,5:1 i kontrast mot bakgrunden (WCAG AA), accentfärgerna minst 3:1.
- Räkna inte ut skalor, det gör sajten själv.

Exempel på formatet:
${EXAMPLE}

Temat jag gillar (beskrivning, färger eller länk):
`;
