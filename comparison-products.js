// Synced from MeteoCore visuals/forecast_products.json.
export const COMPARISON_PRODUCTS={
  "temperature": {
    "label": "Temperatur i 2 m",
    "unit": "°C",
    "interval_hours": 0,
    "api_field": "temperature_2m",
    "api_unit": "°C",
    "axis": "zero_reference",
    "minimum": -100,
    "maximum": 70
  },
  "wind": {
    "label": "Middelvind i 10 m",
    "unit": "m/s",
    "interval_hours": 0,
    "api_field": "wind_speed_10m",
    "api_unit": "m/s",
    "axis": "zero_base",
    "minimum": 0,
    "maximum": 150
  },
  "pressure": {
    "label": "Lufttryk ved havniveau",
    "unit": "hPa",
    "interval_hours": 0,
    "api_field": "pressure_msl",
    "api_unit": "hPa",
    "axis": "data_range",
    "minimum": 800,
    "maximum": 1100
  },
  "precipitation6h": {
    "label": "Nedbør de seneste 6 timer",
    "unit": "mm",
    "interval_hours": 6,
    "api_field": "precipitation",
    "api_unit": "mm",
    "axis": "zero_base",
    "minimum": 0,
    "maximum": null
  },
  "dewpoint": {
    "label": "Dugpunkt i 2 m",
    "unit": "°C",
    "interval_hours": 0,
    "api_field": "dew_point_2m",
    "api_unit": "°C",
    "axis": "zero_reference",
    "minimum": -100,
    "maximum": 70
  },
  "humidity": {
    "label": "Relativ fugtighed i 2 m",
    "unit": "%",
    "interval_hours": 0,
    "api_field": "relative_humidity_2m",
    "api_unit": "%",
    "axis": "percent",
    "minimum": 0,
    "maximum": 100
  },
  "cloudcover": {
    "label": "Samlet skydække",
    "unit": "%",
    "interval_hours": 0,
    "api_field": "cloud_cover",
    "api_unit": "%",
    "axis": "percent",
    "minimum": 0,
    "maximum": 100
  },
  "visibility": {
    "label": "Sigtbarhed",
    "unit": "m",
    "interval_hours": 0,
    "api_field": null,
    "api_unit": "m",
    "axis": "zero_base",
    "minimum": 0,
    "maximum": null
  }
};
