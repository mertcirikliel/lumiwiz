const DAY_MS = 86_400_000;
const J2000 = Date.UTC(2000, 0, 1, 12);
const radians = (degrees) => (degrees * Math.PI) / 180;
const degrees = (value) => (value * 180) / Math.PI;

/**
 * Sunrise and sunset for the local calendar day of the date, accurate to a few minutes.
 * Returns null where the sun does not rise or set that day.
 */
export function sunTimes(date, { latitude, longitude }) {
  const noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTime();
  const day = Math.round((noon - J2000) / DAY_MS + longitude / 360);
  const meanNoon = day - longitude / 360;
  const anomaly = radians((357.5291 + 0.98560028 * meanNoon) % 360);
  const center = 1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly);
  const ecliptic = radians((degrees(anomaly) + center + 282.9372) % 360);
  const transit = meanNoon + 0.0053 * Math.sin(anomaly) - 0.0069 * Math.sin(2 * ecliptic);
  const declination = Math.asin(Math.sin(ecliptic) * Math.sin(radians(23.4397)));
  // -0.833° accounts for refraction and the width of the sun.
  const cosHour =
    (Math.sin(radians(-0.833)) - Math.sin(radians(latitude)) * Math.sin(declination)) /
    (Math.cos(radians(latitude)) * Math.cos(declination));
  if (Math.abs(cosHour) > 1) return null;
  const half = degrees(Math.acos(cosHour)) / 360;
  return {
    sunrise: new Date(J2000 + (transit - half) * DAY_MS),
    sunset: new Date(J2000 + (transit + half) * DAY_MS),
  };
}
