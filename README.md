# Tangram

Ett läggpussel från Kina, *qīqiǎobǎn* (七巧板, ungefär ”sju skickliga brädor”), för fk–9. Barnet drar,
vrider och vänder sju bitar ur en kvadrat tills de täcker en figur. 23 figurer: tio bilder och alla 13
konvexa former. Del av serien **Världens spel** på skolappar.org.

- `index.html` – meny, figurval, kortet ”Var kommer spelet ifrån?”, spelet (SVG, ingen byggsteg).
- `app.js` – bitarna, dra/vrida/vända, fästning mot hörn, kontroll av ytan, Kottens tips, testkroken `window.__tg`.
- `figurer.js` – de 23 figurerna, var och en med en lösning (bit, vridning, spegling, läge).
- `ursprung.js` + `style.css` – seriens ram (karta, tidslinje, ord, ”Visste du?”, ”Vi vet inte säkert”,
  släktträd), likadan i alla spel i serien.
- `kotten.js`, `kotten/`, `sma-ljud.js` – maskoten och de små ljuden (samma filer som i de andra apparna).
- `larare.html` – för lärare: regler, Lgr22, källor, diskussionsfrågor.
- `sw.js`, `manifest.webmanifest` – fungerar offline och kan läggas på hemskärmen.

## Regler (så som appen spelar dem)

- Sju bitar: två stora trianglar, en mellanstor, två små, en kvadrat, en parallellogram. Alla ska användas
  och de får inte överlappa.
- Dra en bit till figuren; den fästs när ett hörn hamnar nära ett hörn i figuren eller en annan bit.
- Tryck på en bit eller på **Vrid**: ett åttondels varv (45°). **Vänd**: spegelvänd.
- Klart när bitarna täcker figuren (en rasterkontroll av ytan, med liten tolerans för det som saknas,
  sticker ut eller överlappar). Varje lösning som täcker figuren godkänns, inte bara den sparade.
- Med linjer (bitarnas platser syns) eller utan linjer (bara konturen).
- ”Lär dig”: fyra steg – dra (Sköldpadda), vrida (Båt), vända (Gran), alla sju (Kvadrat).
- Ingen motståndare. Frågetecknet: Kotten visar först var en bit ska ligga, andra gången lägger den biten.

Mått: den lilla triangeln har kateterna 1, så hela kvadraten har sidan 2√2 och arean 8. Bitarnas
vridning är 45° · k efter en eventuell spegling. De 13 konvexa formerna hittades med en sökning över
alla konvexa polygoner av rätt area i halvenhetsgittret och en lösare som lägger bitarna (Wang och
Hsiung visade 1942 att det är exakt 13).

## Testkrok

```js
__tg.figures()                    // figurernas namn i ordning
__tg.start(i, linjer)             // figur i (0–22), med eller utan linjer
__tg.lesson(i)                    // lektionssteg i (0–3)
__tg.place(i, k, flip, dx, dy)    // lägg bit i med vridning k, spegling, läge i figurens koordinater; true när klar
__tg.hint()                       // Kottens tips (visa, sedan lägga)
__tg.solve()                      // tips tills figuren är klar
__tg.turn(i), __tg.flip(i)        // vrid / vänd bit i
__tg.screenOf(i), __tg.screenTarget(i)  // skärmpunkter för ett riktigt drag med musen
__tg.next()                       // knappen ”Nästa”
__tg.state()                      // { figure, name, solved, lesson, lines, pieces, filled, done, text, errs }
```

## AI

Texten, figurerna och Kottens tips skrevs med AI när spelet byggdes och ligger färdiga i appen. Inget
skickas till någon AI när barnet spelar, inget barns data lämnar enheten och barnet kan därför aldrig
få ett oväntat svar.

## Drift

Statisk sida. `Dockerfile` + `deploy/nginx.conf` (nginx på port 8080) som de andra apparna.
Adress när den publiceras: https://tangram.skolappar.org/
