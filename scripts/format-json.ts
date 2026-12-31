import process from 'node:process';
import Area from 'jsts/org/locationtech/jts/algorithm/Area.js';
import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import Envelope from 'jsts/org/locationtech/jts/geom/Envelope.js';
import GeoJSONReader from 'jsts/org/locationtech/jts/io/GeoJSONReader.js';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import IsValidOp from 'jsts/org/locationtech/jts/operation/valid/IsValidOp.js';
import Orientation from 'jsts/org/locationtech/jts/algorithm/Orientation.js';
import OverlayOp from 'jsts/org/locationtech/jts/operation/overlay/OverlayOp.js';
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js';
import type GeometryCollection from 'jsts/org/locationtech/jts/geom/GeometryCollection.js';
import type JstsGeometry from 'jsts/org/locationtech/jts/geom/Geometry.js';
import type Polygon from 'jsts/org/locationtech/jts/geom/Polygon.js';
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

const factory = new GeometryFactory();
const reader = new GeoJSONReader(factory);

function getMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// Returns a description of what's wrong with the geometry, or null if it's valid
function getGeometryError(geometry: MultiPolygon): string | null {
  try {
    const error = new IsValidOp(reader.read(geometry)).getValidationError();
    if (!error) return null;
    const { x, y } = error.getCoordinate();
    return `${error.getMessage()} at [${x}, ${y}]`;
  } catch (err) {   // the reader throws if a ring isn't closed or has too few points
    return getMessage(err);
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

interface Region {
  name: string;
  geometry: JstsGeometry;
}

// Returns the polygons in an overlay result, which can also contain points, lines and empty polygons
// (none of those have an area)
function getPolygons(geometry: GeometryCollection): Array<Polygon> {
  return Array.from({ length: geometry.getNumGeometries() }, (_, i): Polygon => geometry.getGeometryN(i))
    .filter((part) => part.getArea() > 0);
}

// Returns the area inside the polygon's exterior ring in km², using an equal-area projection
function getOuterArea(polygon: Polygon): number {
  const toRadians = Math.PI / 180;
  const coords: Array<Coordinate> = polygon.getExteriorRing().getCoordinates();
  const projected = coords.map(({ x, y }) => new Coordinate(x * toRadians, Math.sin(y * toRadians)));
  return Area.ofRing(projected) * 6371 ** 2;
}

// Returns a description of each pair of regions that overlap
function getOverlapErrors(regions: Array<Region>): Array<string> {
  const errors: Array<string> = [];
  regions.forEach((a, i) => {
    for (const b of regions.slice(i + 1)) {
      if (!a.geometry.getEnvelopeInternal().intersects(b.geometry.getEnvelopeInternal())) continue;
      try {
        const [overlap] = getPolygons(OverlayOp.intersection(a.geometry, b.geometry))
          .sort((p1, p2) => p2.getArea() - p1.getArea());
        if (!overlap) continue;
        const { x, y } = overlap.getCoordinate();
        errors.push(`'${a.name}' and '${b.name}' overlap near [${x}, ${y}]`);
      } catch (err) {   // JSTS can throw if the borders cross at a very narrow angle
        errors.push(`Can't compare '${a.name}' and '${b.name}': ${getMessage(err)}`);
      }
    }
  });
  return errors;
}

// The enclosed gaps that aren't mistakes are open sea. They're between at least 3 regions, and the smallest is about 950 km².
const minGapRegions = 3;
const minGapArea = 900;

// Returns a description of each enclosed gap that has too few regions around it, or is too small
function getGapErrors(regions: Array<Region>): Array<string> {
  const errors: Array<string> = [];
  try {
    // Subtract the regions from a box around the world. Looking for holes in the union isn't enough,
    // because a gap between regions that only touch at points isn't a hole.
    const world = factory.toGeometry(new Envelope(-181, 181, -91, 91));
    const union = UnaryUnionOp.union(factory.createGeometryCollection(regions.map((region) => region.geometry)));
    for (const gap of getPolygons(OverlayOp.difference(world, union))) {
      if (gap.getEnvelopeInternal().equals(world.getEnvelopeInternal())) continue;   // the ocean
      const area = getOuterArea(gap);
      const names = regions
        .filter(({ geometry }) => geometry.getEnvelopeInternal().intersects(gap.getEnvelopeInternal()))
        .filter(({ geometry }) => OverlayOp.intersection(geometry, gap).getLength() > 0)   // not just touching at a point
        .map((region) => `'${region.name}'`);
      if (names.length >= minGapRegions && area >= minGapArea) continue;
      const { x, y } = gap.getCoordinate();
      errors.push(`Gap of ${Number(area.toPrecision(2))} km² next to ${names.join(', ')} near [${x}, ${y}]`);
    }
  } catch (err) {
    errors.push(`Can't check for gaps: ${getMessage(err)}`);
  }
  return errors;
}

// Neighbors should share the exact same points along their border. If one of them lacks a point,
// they overlap, or there's a gap between them. Returns a description of each place where that happens.
// (the geometries must be valid)
function getNeighborErrors(features: Array<BorderFeature>): Array<string> {
  const regions = features
    .filter((feature) => feature.geometry)
    .map((feature): Region => ({ name: feature.properties.nameEn, geometry: reader.read(feature.geometry) }));
  return [...getOverlapErrors(regions), ...getGapErrors(regions)];
}

const errors: Array<string> = [];

// Round the coordinates, then check the result, because rounding can make a valid polygon invalid.
// Don't repair it here: neighbors share border points, so changing one feature could open a gap or overlap.
function processGeometry(feature: BorderFeature): void {
  const geometry = feature.geometry;
  if (!geometry) return;

  const name = feature.properties.nameEn;
  if (geometry.type !== 'MultiPolygon') {
    errors.push(`Invalid geometry for '${name}': Expected a MultiPolygon, found a ${geometry.type}`);
    return;
  }

  roundCoordinatePrecision(geometry); // remove any unncessary precision
  const error = getGeometryError(geometry);
  if (error) {
    errors.push(`Invalid geometry for '${name}': ${error}`);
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

if (!errors.length) {
  errors.push(...getNeighborErrors(features));
}

if (errors.length) {
  for (const error of errors) {
    console.error(`Error:  ${error}`);
  }
  console.error('borders.json was not changed. Fix the geometry and try again.');
  process.exit(1);
}

await Bun.write(bordersFile, outstring);
