import process from 'node:process';
import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import GeoJSONReader from 'jsts/org/locationtech/jts/io/GeoJSONReader.js';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import IsValidOp from 'jsts/org/locationtech/jts/operation/valid/IsValidOp.js';
import Orientation from 'jsts/org/locationtech/jts/algorithm/Orientation.js';
import type { Feature, Geometry, MultiPolygon } from 'geojson';
import type { RegionFeatureProperties } from '../src/types.ts';

// The source data has only some of the properties; the rest are filled in at load time
type BorderProperties = Partial<RegionFeatureProperties> & Pick<RegionFeatureProperties, 'wikidata' | 'nameEn'>;
type BorderFeature = Feature<Geometry | null, BorderProperties>;
type BorderCollection = Record<string, unknown> & { features: Array<BorderFeature> };

const bordersFile = Bun.file('./src/data/borders.json');
const borders = await bordersFile.json() as BorderCollection;

const allowedKeys = ['type', 'features'];
for (const key in borders) {
  if (allowedKeys.indexOf(key) === -1) {
    delete borders[key];
  }
}

const { features, ...collection } = borders;

let outstring = JSON.stringify(collection);
outstring = outstring.substring(0, outstring.length - 1);
outstring += ',"features":[\n';

features.sort((feature1, feature2) => {
  let code1 = feature1.properties.iso1A2 ?? '';
  let code2 = feature2.properties.iso1A2 ?? '';
  let compare = code1.localeCompare(code2, 'en');
  if (compare) return compare;

  code1 = feature1.properties.m49 ?? '';
  code2 = feature2.properties.m49 ?? '';
  compare = code1.localeCompare(code2, 'en');
  if (compare) return compare;

  const id1 = parseInt(feature1.properties.wikidata.slice(1), 10);
  const id2 = parseInt(feature2.properties.wikidata.slice(1), 10);
  return id1 - id2;
});

function roundCoordinatePrecision(geometry: MultiPolygon): void {
  for (const polygon of geometry.coordinates) {
    for (const ring of polygon) {
      ring.forEach((point, i) => {
        ring[i] = point.map((coord) => Math.round(coord * 100000) / 100000);
      });
    }
  }
}

const reader = new GeoJSONReader(new GeometryFactory());

// Returns a description of what's wrong with the geometry, or null if it's valid
function getGeometryError(geometry: MultiPolygon): string | null {
  try {
    const error = new IsValidOp(reader.read(geometry)).getValidationError();
    if (!error) return null;
    const { x, y } = error.getCoordinate();
    return `${error.getMessage()} at [${x}, ${y}]`;
  } catch (err) {   // the reader throws if a ring isn't closed or has too few points
    return err instanceof Error ? err.message : String(err);
  }
}

// ensure exterior rings are counter-clockwise and interior rings are clockwise
// (JSTS's `normalize()` would also reorder the points)
function rewind(geometry: MultiPolygon): void {
  for (const polygon of geometry.coordinates) {
    polygon.forEach((ring, i) => {
      const isExterior = i === 0;
      const coords = ring.map(([x, y]) => new Coordinate(x, y));
      if (Orientation.isCCW(coords) !== isExterior) ring.reverse();
    });
  }
}

const allowedProperties = [
  'iso1A2',
  'iso1A3',
  'iso1N3',
  'm49',
  'wikidata',
  'ccTLD',
  'nameEn',
  'aliases',
  'country',
  'groups',
  'level',
  'isoStatus',
  'driveSide',
  'roadSpeedUnit',
  'roadHeightUnit',
  'callingCodes'
] as const satisfies ReadonlyArray<keyof RegionFeatureProperties>;

// Keep only the allowed properties, and order them as above
function processProperties(feature: BorderFeature): void {
  const properties = feature.properties;
  feature.properties = Object.fromEntries(
    allowedProperties
      .filter((k) => Object.hasOwn(properties, k))
      .map((k) => [k, properties[k]])
  ) as BorderProperties;
}


function validateFeature(feature: BorderFeature): void {
  if (!feature.geometry) {
    const name = feature.properties.nameEn;
    if (feature.properties.roadSpeedUnit) {
      console.warn(`Warning:  '${name}' has no geometry but has 'roadSpeedUnit'`);
    }
    if (feature.properties.roadHeightUnit) {
      console.warn(`Warning:  '${name}' has no geometry but has 'roadHeightUnit'`);
    }
    if (feature.properties.driveSide) {
      console.warn(`Warning:  '${name}' has no geometry but has 'driveSide'`);
    }
    if (feature.properties.callingCodes) {
      console.warn(`Warning:  '${name}' has no geometry but has 'callingCodes'`);
    }
    if (feature.properties.groups) {
      console.warn(`Warning:  '${name}' has no geometry but has 'groups'`);
    }
  }
}

const geometryErrors: Array<string> = [];

// Round the coordinates, then check the result, because rounding can make a valid polygon invalid.
// Don't repair it here: neighbors share border points, so changing one feature could open a gap or overlap.
function processGeometry(feature: BorderFeature): void {
  const geometry = feature.geometry;
  if (!geometry) return;

  const name = feature.properties.nameEn;
  if (geometry.type !== 'MultiPolygon') {
    geometryErrors.push(`'${name}': Expected a MultiPolygon, found a ${geometry.type}`);
    return;
  }

  roundCoordinatePrecision(geometry); // remove any unncessary precision
  const error = getGeometryError(geometry);
  if (error) {
    geometryErrors.push(`'${name}': ${error}`);
  } else {
    rewind(geometry);
  }
}

for (const [i, feature] of features.entries()) {
  processProperties(feature); // sort properties and strip unrecognized ones
  processGeometry(feature);
  validateFeature(feature);

  outstring += JSON.stringify(feature);
  if (i !== features.length - 1) {
    outstring += ',';
  }
  outstring += '\n';
}
outstring += ']}';

if (geometryErrors.length) {
  for (const error of geometryErrors) {
    console.error(`Error:  Invalid geometry for ${error}`);
  }
  console.error('borders.json was not changed. Fix the geometry and try again.');
  process.exit(1);
}

await Bun.write(bordersFile, outstring);
