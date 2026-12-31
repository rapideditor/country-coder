import { afterEach, beforeEach, describe, it } from 'bun:test';
import { strict as assert } from 'node:assert';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import type { Geometry, Position } from 'geojson';

const script = resolve(import.meta.dir, '../scripts/format-json.ts');


describe('format-json', () => {
  const shell = [[0, 0], [5, 0], [5, 5], [0, 5], [0, 0]];   // counterclockwise
  const hole = [[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]];    // clockwise
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'format-json-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  // Runs the script on a copy of the project layout that has only the given geometry, and optionally some neighbors
  async function format(...geometries: [Geometry, ...Geometry[]]) {
    const file = Bun.file(join(dir, 'src/data/borders.json'));
    const features = geometries.map((geometry, i) => ({
      type: 'Feature',
      properties: { wikidata: `Q${i + 1}`, nameEn: i ? `Neighborland ${i}` : 'Testland' },
      geometry
    }));
    const before = JSON.stringify({ type: 'FeatureCollection', features });
    await Bun.write(file, before);

    const proc = Bun.spawnSync([process.execPath, script], { cwd: dir });
    const after = await file.text();
    return {
      exitCode: proc.exitCode,
      stderr: proc.stderr.toString(),
      unchanged: after === before,
      geometry: JSON.parse(after).features[0].geometry as Geometry
    };
  }

  const multiPolygon = (...rings: Position[][]): Geometry => ({ type: 'MultiPolygon', coordinates: [rings] });

  it('rounds coordinates to 5 decimals', async () => {
    const result = await format(multiPolygon([[0, 0], [5.000004, 0], [5, 5], [0, 5], [0, 0]]));
    assert.equal(result.exitCode, 0, result.stderr);
    assert.deepEqual(result.geometry, multiPolygon(shell));
  });

  it('winds exterior rings counterclockwise and holes clockwise', async () => {
    const enclave = multiPolygon(hole.toReversed());
    const result = await format(multiPolygon(shell.toReversed(), hole.toReversed()), enclave);
    assert.equal(result.exitCode, 0, result.stderr);
    assert.deepEqual(result.geometry, multiPolygon(shell, hole));
  });

  it('fails without writing if the geometry is invalid', async () => {
    const result = await format(multiPolygon([[0, 0], [2, 2], [2, 0], [0, 2], [0, 0]]));
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /'Testland': Self-intersection at \[1, 1\]/);
    assert.ok(result.unchanged);
  });

  it('fails without writing if rounding makes the geometry invalid', async () => {
    const collapsing = [[1, 1], [1, 1.000004], [1.000004, 1], [1, 1]];
    const result = await format(multiPolygon(shell, collapsing));
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /'Testland': Too few distinct points in geometry component at \[1, 1\]/);
    assert.ok(result.unchanged);
  });

  it('fails without writing if a ring is not closed', async () => {
    const result = await format(multiPolygon(shell.slice(0, 4)));
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /'Testland': .*closed/);
    assert.ok(result.unchanged);
  });

  it('fails without writing if the geometry is not a MultiPolygon', async () => {
    const result = await format({ type: 'Polygon', coordinates: [shell] });
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /'Testland': Expected a MultiPolygon, found a Polygon/);
    assert.ok(result.unchanged);
  });

  // `shell` on the left and a neighbor on the right, with an extra border point at the given longitude
  const shellWithPoint = (x: number) => multiPolygon([[0, 0], [5, 0], [x, 2.5], [5, 5], [0, 5], [0, 0]]);
  const neighbor = multiPolygon([[5, 0], [10, 0], [10, 5], [5, 5], [5, 0]]);

  it('accepts neighbors that share their border points', async () => {
    const result = await format(multiPolygon(shell), neighbor);
    assert.equal(result.exitCode, 0, result.stderr);
  });

  it('fails without writing if neighbors overlap', async () => {
    const result = await format(shellWithPoint(5.001), neighbor);
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /'Testland' and 'Neighborland 1' overlap near \[5/);
    assert.ok(result.unchanged);
  });

  it('fails without writing if there is a gap between two neighbors', async () => {
    const result = await format(shellWithPoint(4.9), neighbor);
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /Gap of 3100 km² next to 'Testland', 'Neighborland 1' near \[/);
    assert.ok(result.unchanged);
  });

  // Three regions around a triangle with corners at [0, 0], [size, 0] and [0, size]
  const around = (size: number) => [
    multiPolygon([[0, 0], [0, -5], [5, -5], [size, 0], [0, 0]]),
    multiPolygon([[0, 0], [0, size], [-5, 5], [-5, 0], [0, 0]]),
    multiPolygon([[size, 0], [5, 5], [0, size], [size, 0]])
  ] as const;

  it('fails without writing if there is a small gap between three neighbors', async () => {
    const result = await format(...around(0.05));
    assert.equal(result.exitCode, 1);
    assert.match(result.stderr, /Gap of 15 km² next to 'Testland', 'Neighborland 1', 'Neighborland 2' near \[/);
    assert.ok(result.unchanged);
  });

  it('accepts a large gap between three neighbors', async () => {
    const result = await format(...around(1));
    assert.equal(result.exitCode, 0, result.stderr);
  });
});
