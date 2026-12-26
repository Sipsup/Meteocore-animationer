# MeteoCore Animationer · 0.3

Mobil browserprototype for **temperatur i 2 m, middelvind i 10 m, sigtbarhed og lufttryk ved havniveau**, native HARMONIE DINI 2 km Lambert-gitter. Appen er statisk og kører på GitHub Pages; ingen backend, credentials, Actions til rendering, automatisk polling, eller private MeteoCore-data. Klik aktiverer ét metadataopslag og én afgrænset dataforespørgsel på 6 eller 12 timer. Kun valgte parameter hentes (vind kræver u- og v-komponent). Fejl vises uden genforsøg eller fallback til en anden model. Ingen meteorologiske mellembilleder er genereret. Projektet er en prototype og ikke et operativt produkt.

- Temperatur: D+ mobilprøveskala med fast −30 til +40 °C og større kontrast ved normale plusgrader; private MeteoCore-profil er uændret. Stiplede isotermer pr. 5 °C.
- Vind: fælles MeteoCore-profil, middelvind i m/s, Beaufort og korrekt drejede vindfaner i knob; bruger native u/v.
- Sigt: profil C, rød strengt under 100 m, øvrige grænser fra MeteoCore, transparent farve fra 5000 m; manglende data skraveres.
- Tryk: havniveautryk i hPa; eksisterende foreløbig rapportskala, isobarer hver 10 hPa.
- Én signaturforklaring per kort, også ved zoom og PNG. Native gitter, fuld Natural Earth-kystgeometri og visning af temperatur-/parameterinterval i kortudsnittet. 

## Videre udvikling

DINI EPS: start med direkte dokumenterede P10/P50/P90 for et tidspunkt eller en eksplicit akkumulering. Ingen summering af percentiler eller sandsynlighedsudledning ved andre tærskler. Sammenlign DINI med ECMWF IFS, ICON-D2 og AIFS ved samme gyldighed og fælles parameter/enhed; eksplicit modelstart, modelopløsning og datakilde. Ingen skjult interpolation eller modelskift. Native sammenligningsgitre kræver særskilt datakilde- og kvotekontrol.

## Kilder
- DMI Forecast EDR: https://www.dmi.dk/friedata/dokumentation/forecast-data-edr-api
- DMI HARMONIE EDR parameterliste: https://www.dmi.dk/friedata/dokumentation/data/weather-model-harmonie-edr-api-parameter-list
- DMI Open Data, data hentet på bestilling og bearbejdet i browseren; https://creativecommons.org/licenses/by/4.0/
- Natural Earth 1:10m Admin 0: https://www.naturalearthdata.com/ (public domain).
