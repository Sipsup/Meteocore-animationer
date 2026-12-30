# MeteoCore Animationer · 0.10

Statisk GitHub Pages-prototype. Ingen Cloudflare, backend, credentials, rendering-workflow eller automatisk polling. Data hentes kun ved brugerklik. Fire visninger: DINI, DINI EPS, Sammenligning og 7 døgn.

## DINI

Native 2 km Lambert-gitter. Temperatur (mobil D+, −30 til +40 °C, 5°C isotermer), vind (native u/v, m/s og vindfaner i knob), sigt (profil C; rød <100 m; transparent ≥5000 m), tryk (hPa, 10 hPa isobarer). Én metadata- og én afgrænset dataforespørgsel for 6/12 timer. Bevarer zoom, tids-slider, pause og PNG; ingen ændring i den deterministiske metode.

## DINI EPS

Fælles produktkontrakt: temperatur 2 m, sigtbarhed og direkte 6-timers nedbør P10/P50/P90. Vælg enkeltfraktil eller alle tre synkroniserede kort, én fælles legend. Gyldighed i dansk tid. Ingen nye opslag ved skift af fraktil. Hent ét instance-metadataopslag og én afgrænset NetCDF-forespørgsel med tre parametre; max 32 MiB, ingen retry ved 429. Nedbør vælger en kørsel med komplet seks-timersperiode. Nativ projektion via DMI collection-WKT i eps-projection.json og fast verificeret DK-referenceakse, når NetCDF mapping er udeladt. Afvis uventede enheder/akser, manglende tider og krydsende fraktiler. Små negative nedbørsværdier inden for 0,002 mm afrundes til 0; kun krydsende nedbørstripletter med alle tre efter den eksisterende negative behandling i [0, 0,002] mm sættes til nul. Ellers afvises krydsning. Separate korrektionstal, ingen ændring af rådata. Grå skravering for manglende tripletter. Ingen sandsynlighedsudledning, ingen summering af fraktiler.

## Sammenligning

Standard fra MeteoCore: DINI blå rombe, IFS orange cirkel, ICON-D2 grøn firkant, AIFS lilla trekant, samme punkt og dansk gyldighedsakse; starttid for hver model og timeværdier i foldbar tabel. Kort er ikke standard. Live temperatur, middelvind i 10 m, havniveautryk, 6-timers nedbør, dugpunkt, relativ fugtighed og samlet skydække ved punkt: én manuel forespørgsel til Open-Meteo Single Runs med fire eksplicitte modeller, én fælles UTC-modelstart (seneste 6-timers start, mindst 8 timer gammel), ingen model-fallback, nærmeste gitterpunkt, uden højdetilpasning, timeinterpolation kan forekomme. Gratis API kun privat/ikke-kommerciel brug, kræver aktivt valg. Ikke operativt produkt; faglig/kommerciel brug benytter i stedet lokalt importerede, godkendte MeteoCore JSON-data. Import understøtter alle disse parametre samt sigt, og et valgfrit matchende direkte EPS P10–P90/P50 for de tre eksisterende EPS-produkter. 6-timers modelnedbør summerer netop seks foregående hele timeintervaller pr. model, ingen EPS-sum eller udfyldning af mangler. Open-Meteos timeværdier kan være interpolerede/fordelte, især AIFS. Sigt tilbydes ikke live, da ICON-D2 og AIFS manglede feltet ved faktisk test 27/12. Tryk bruger dataområdet, fugt/skydække fast 0–100 %. Historisk eksempel fra station 06174, 19. december 2026 kl. 00 UTC, 24 timer, faktiske tidligere data fra Open-Meteo Single Runs, CC BY 4.0, bearbejdet i MeteoCore. Ingen livekald når eksempel eller egen fil åbnes. Grafen gemmes med kilder/modelstarter.

## Kilder

- DMI Forecast EDR: https://www.dmi.dk/friedata/dokumentation/forecast-data-edr-api
- DMI EPS-parametre: https://www.dmi.dk/friedata/dokumentation/data/weather-model-harmonie-edr-api-parameter-list
- DMI EPS native WKT: https://opendataapi.dmi.dk/v1/forecastedr/collections/harmonie_dini_eps_percentiles?f=JSON
- Open-Meteo Single Runs: https://open-meteo.com/en/docs/single-runs-api · vilkår https://open-meteo.com/en/terms
- Vejrdata CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- Natural Earth 1:10m Admin 0: https://www.naturalearthdata.com/ (public domain).

Offline tests: `node test-data.mjs` (ingen netværk). Valgfri lokale faktiske testfiler fra udviklingssagen kan tilføjes som argumenter.

## Nyt i 0.6

Import af punktdatamotorens case.json (MeteoCore PR8): fuldt eller delvist manglende modeller kan kun vises med konsistent eksplicit availability-status, gyldigheder, antal og årsag. Ukendt modelstart vises som ukendt. DINI-referencens eventuelle fravær markeres. Mindst én model skal have data. Eksisterende firemodel-filer og privat live-API bevarer deres gamle kontrol. Native markører og isolerede EPS-tripletter vises uden interpolation. Ingen nye eksterne forespørgsler.

## Nyt i 0.7 · Syvdøgnsudsigt
Genbrugelig week.js: én manuel Single Runs-forespørgsel for Køge og fire omkringliggende punkter (~20 km). Fælles 6-timers modelstart mindst 8 timer gammel. Syv hele døgn fra i morgen, 06–18 og 18–06 Europe/Copenhagen (DST håndteres via UTC-grænser). Punktdata: DINI prioriteres for hver komplet dag- eller natperiode, ellers ECMWF IFS. Dag/nat min/max af timeværdier, temperaturkurve med varm/kold farve. Vindstød kun fra den valgte model. Ingen udfyldning af huller inden for perioden; modelskift vises. Tekst/ikon er regelbaseret, byger vurderes på de fem punkter (ikke fladedækkende). Ingen automatisk polling. Privat/ikke-kommerciel brug. Kilde og modeldækning på visningen. Test: node test-week.mjs.

## Nyt i 0.8 · Danmark og Køge
Danmark er standard: 29 repræsentative danske landpositionspunkter fra DMI stationsrosteren 29/12/2026, fordelt på otte regioner inkl. Bornholm, kun landstationer (ikke fuld national gitterverifikation). Open-Meteo land-cell selection. En enkelt manuel forespørgsel med to eksplicitte modeller; DINI vælges for hele perioden, kun hvis alle landpunkter har komplet dækning; ellers IFS. Spænd over alle samplede timeværdier, temperaturbånd viser geografisk min/max, ikke ensemble. Vinden vises som interval af punktmedianer, maksimal rapporteret gust. Regionale modeltekster og vejrikoner; sol vises ved byger kun ved tilstrækkelig lav skydækkeandel. Køge bevares separat med tidligere punktmetode.

Solikoner vurderes kun fra skydækket i astronomiske dagtimer, dvs. ikke ud fra mørke morgen-/aftentimer; lokal tåge i landsoversigten kræver mindst to på hinanden følgende prognosetimer ved et landpunkt.

## Nyt i 0.9 · Kort IFS-kørsel
Bevar nyeste fælles 6-timers modelstart mindst 8 timer gammel (inklusive 06/18 UTC). Ved kort 06/18 UTC IFS og utilstrækkelig dækning hentes højst én ekstra IFS-forespørgsel for foregående 00/12 UTC-kørsel. Kun hele manglende dag-/natperioder erstattes; alle komplette primære DINI/IFS-perioder bevares, ingen blanding af modelstarter inden for perioden. Model og eksakt UTC-start vises separat ved dag og nat. Ingen automatisk polling, ingen retry ved 429. Ved reservefejl vises primære perioder samt konkret fejl. ECMWF køreplan: https://www.ecmwf.int/en/forecasts/datasets/set-i .

## Nyt i 0.10 · Vandret syvdøgnsvisning
Alle syv kort ligger i én kronologisk række, første dag længst til venstre. På små skærme vandret scroll med let scroll-snap og et synligt tip; på store skærme kan hele rækken ses samtidig. Ny hentning starter til venstre. Ingen ændring af modelvalg, kilder eller API-forbrug.
