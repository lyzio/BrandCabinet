# BrandCabinet

En liten brandbook: teman med färger, fonter, typografi, logotyper, ikonlänkar och användningsregler.
Claude läser temana som JSON på `/api/teman` och `/api/teman/T-0001`.
Ett tema kan också hämtas som CSS på `/api/teman/T-0001/css`.

Varje tema har en förhandsvisning med läsbarhetskontroll (WCAG), kan läsas in från text
(se [FORMAT.md](FORMAT.md)) och har fontsökning mot Fontshare och Fontsource. Sökningen och
förhandsvisningen hämtar fonter från externa tjänster.

## Installera (podman och Caddy)

1. Hämta `brandcabinet-compose.yaml`, `example.env` och en av filerna i `caddy/`.
2. Döp om `example.env` till `.env` och fyll i `ADMIN_PASSWORD` **eller** `ADMIN_AUTH=proxy`.
   Utan något av dem är admin låst.
3. Starta:

       podman-compose -f brandcabinet-compose.yaml up -d

   Databasen sparas i en namngiven volym. Vill du ha den i en egen mapp, se `DATA_PATH` i `example.env`.

4. Ändra adressen i Caddy-filen, lägg den bland dina Caddy-filer, importera den i `Caddyfile` och ladda om Caddy.
   Med Authelia behöver adressen även tillåtas i Authelias `access_control`.

## Uppdatera

    podman-compose -f brandcabinet-compose.yaml pull
    podman-compose -f brandcabinet-compose.yaml down
    podman-compose -f brandcabinet-compose.yaml up -d
