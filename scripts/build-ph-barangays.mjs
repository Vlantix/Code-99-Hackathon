/**
 * Build a local barangay directory from faeldon/philippines-json-maps.
 *
 * The maps repo publishes one low-resolution GeoJSON file per municipality,
 * each holding that municipality's barangay polygons (PSGC 3Q 2026). CivicLink
 * only needs one point per barangay, so this script downloads every file,
 * reduces each polygon to an area-weighted centroid, and writes a compact
 * array to lib/data/ph-barangays.json for the server to search.
 *
 * Run with: node scripts/build-ph-barangays.mjs
 * Source data: CC BY-IGO (NAMRIA/PSA via OCHA COD-AB); the maps repo itself is
 * MIT licensed. Re-run to refresh when the upstream quarter changes.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAW =
  "https://raw.githubusercontent.com/faeldon/philippines-json-maps/master/latest/geojson";
const API =
  "https://api.github.com/repos/faeldon/philippines-json-maps/contents/latest/geojson";
const OUT = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "lib",
  "data",
  "ph-barangays.json",
);

const headers = { "User-Agent": "civiclink-barangay-import" };

async function getJson(url, attempt = 1) {
  try {
    const response = await fetch(url, { headers });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return await response.json();
  } catch (error) {
    if (attempt >= 3) throw error;
    await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    return getJson(url, attempt + 1);
  }
}

/** Every file name in a directory of the repo, across GitHub's pagination. */
async function listDirectory(path) {
  const names = new Set();
  for (let page = 1; page <= 40; page += 1) {
    const rows = await getJson(`${API}/${path}?per_page=100&page=${page}`);
    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const row of rows) if (row.name?.endsWith(".json")) names.add(row.name);
    if (rows.length < 100) break;
  }
  return [...names];
}

function ringArea(ring) {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area / 2;
}

function ringCentroid(ring) {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const cross = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    area += cross;
    cx += (ring[i][0] + ring[i + 1][0]) * cross;
    cy += (ring[i][1] + ring[i + 1][1]) * cross;
  }
  if (!area) return null;
  return { area: area / 2, x: cx / (3 * area), y: cy / (3 * area) };
}

/** Area-weighted centroid of a polygon (outer ring minus its holes). */
function polygonCentroid(rings) {
  if (!rings.length) return null;
  const outer = ringCentroid(rings[0]);
  if (!outer) return null;

  let area = Math.abs(outer.area);
  let x = outer.x * area;
  let y = outer.y * area;

  for (const hole of rings.slice(1)) {
    const part = ringCentroid(hole);
    if (!part) continue;
    const holeArea = Math.abs(part.area);
    area -= holeArea;
    x -= part.x * holeArea;
    y -= part.y * holeArea;
  }

  if (area <= 0) {
    return { x: outer.x, y: outer.y, areaDeg2: Math.abs(outer.area) };
  }
  return { x: x / area, y: y / area, areaDeg2: area };
}

/** Square kilometres from a polygon area in square degrees. */
function toSquareKm(areaDeg2, latitude) {
  const kmPerDegree = 111.32;
  const cos = Math.cos((latitude * Math.PI) / 180);
  return Math.abs(areaDeg2) * kmPerDegree * kmPerDegree * cos;
}

function featurePoint(feature) {
  const geometry = feature.geometry;
  if (!geometry?.coordinates) return null;

  if (geometry.type === "Polygon") {
    const part = polygonCentroid(geometry.coordinates);
    if (!part) return null;
    return { ...part, areaKm2: toSquareKm(part.areaDeg2, part.y) };
  }

  if (geometry.type === "MultiPolygon") {
    let area = 0;
    let x = 0;
    let y = 0;
    let areaDeg2 = 0;
    for (const rings of geometry.coordinates) {
      const part = polygonCentroid(rings);
      if (!part) continue;
      const weight = Math.abs(ringArea(rings[0]) || 0) || 1;
      area += weight;
      x += part.x * weight;
      y += part.y * weight;
      areaDeg2 += part.areaDeg2;
    }
    if (area > 0) {
      const latitude = y / area;
      return { x: x / area, y: y / area, areaKm2: toSquareKm(areaDeg2, latitude) };
    }
    return null;
  }

  return null;
}

const round = (value) => Math.round(value * 100000) / 100000;

async function main() {
  console.log("Listing regions…");
  const regionFiles = await listDirectory("regions/lowres");
  console.log(`  ${regionFiles.length} regions`);

  const provinceNames = new Map();
  const provinceFiles = [];
  for (const file of regionFiles) {
    const region = await getJson(`${RAW}/regions/lowres/${file}`);
    for (const feature of region.features ?? []) {
      const code = feature.properties.adm2_psgc;
      const name = feature.properties.adm2_en;
      if (!code || !name) continue;
      provinceNames.set(String(code), name);
      provinceFiles.push(String(code));
    }
  }
  console.log(`  ${provinceFiles.length} provinces and districts`);

  const municipalityNames = new Map();
  const municipalityFiles = [];
  for (const province of provinceFiles) {
    const file = `municities-provdist-${province}.0.001.json`;
    const data = await getJson(`${RAW}/provdists/lowres/${file}`);
    for (const feature of data.features ?? []) {
      const code = feature.properties.adm3_psgc;
      const name = feature.properties.adm3_en;
      if (!code || !name) continue;
      municipalityNames.set(String(code), name);
      municipalityFiles.push(String(code));
    }
  }
  console.log(`  ${municipalityFiles.length} municipalities and cities`);

  const rows = [];
  let done = 0;
  const queue = [...municipalityFiles];

  const worker = async () => {
    while (queue.length > 0) {
      const code = queue.shift();
      const file = `bgysubmuns-municity-${code}.0.001.json`;
      let data;
      try {
        data = await getJson(`${RAW}/municities/lowres/${file}`);
      } catch (error) {
        console.error(`  skipped ${code}: ${error.message}`);
        continue;
      }

      const municipality = municipalityNames.get(String(code)) ?? "";
      const provinceCode = String(Math.floor(Number(code) / 100000) * 100000);
      const province = provinceNames.get(provinceCode) ?? "";

      for (const feature of data.features ?? []) {
        const properties = feature.properties ?? {};
        const name = properties.adm4_en;
        const psgc = properties.adm4_psgc;
        if (!name || !psgc) continue;
        const point = featurePoint(feature);
        if (!point) continue;
        rows.push([
          String(psgc),
          name,
          municipality,
          province,
          round(point.y),
          round(point.x),
          Math.round(point.areaKm2 * 100) / 100,
        ]);
      }

      done += 1;
      if (done % 100 === 0) console.log(`  ${done}/${municipalityFiles.length}`);
    }
  };

  await Promise.all(Array.from({ length: 10 }, worker));

  rows.sort((a, b) => a[0].localeCompare(b[0]));
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(rows), "utf8");

  const provinces = new Set(rows.map((row) => row[3]));
  console.log(
    `\nWrote ${rows.length} barangays across ${provinces.size} provinces to ${OUT}`,
  );
  console.log(`File size: ${(JSON.stringify(rows).length / 1048576).toFixed(2)} MB`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
