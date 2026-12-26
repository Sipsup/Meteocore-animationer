# MeteoCore Animationer · 0.1

Mobil browserprototype for temperatur i 2 m, DINI native Lambert-gitter. Appen er statisk og kører på GitHub Pages; ingen backend, credentials, Actions til rendering, automatisk polling, eller private MeteoCore-data. Klik aktiverer ét metadataopslag og én afgrænset dataforespørgsel på 6 eller 12 timer. Der kan opstå DMI-rate limits/formatændringer. Fejl vises uden genforsøg eller fallback til en anden model. Native gitter, temperaturprofil og 5 °C stiplede isotermer; kortets geografi er Natural Earth (public domain) i forenklet geometri. Mellembilleder er ikke genereret. Projektet er en prototype og ikke et operativt produkt.

- DMI Forecast EDR: https://www.dmi.dk/friedata/dokumentation/forecast-data-edr-api
- DMI Open Data, data hentet på bestilling og bearbejdet i browseren; https://creativecommons.org/licenses/by/4.0/
- Natural Earth 1:10m Admin 0: https://www.naturalearthdata.com/ (public domain), forenklet til mobilvisning.
