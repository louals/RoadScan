/** Check whether finite coordinates fall inside the supported Algeria bounds. */
export function isAlgeriaCoordinate(latitude, longitude) {
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude >= 18.9
    && latitude <= 37.2
    && longitude >= -8.7
    && longitude <= 12.1;
}

/** Parse decimal coordinates accepting either dot or comma as the decimal mark. */
export function parseAlgeriaCoordinates(latitude, longitude) {
  const parse = (value) => {
    const normalized = String(value).trim().replace(",", ".");
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return Number.NaN;
    return Number(normalized);
  };
  const coordinates = { latitude: parse(latitude), longitude: parse(longitude) };
  return isAlgeriaCoordinate(coordinates.latitude, coordinates.longitude) ? coordinates : null;
}
