import { afterEach, beforeEach, describe, it } from 'bun:test';
import { strict as assert } from 'node:assert';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import process from 'node:process';
import type { Geometry, Position } from 'geojson';

const script = resolve(import.meta.dir, '../scripts/format-json.js');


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

  // Runs the script on a copy of the project layout that has only the given geometry
  async function format(geometry: Geometry) {
    const file = Bun.file(join(dir, 'src/data/borders.json'));
    const before = JSON.stringify({
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { wikidata: 'Q1', nameEn: 'Testland' }, geometry }]
    });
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
    const result = await format(multiPolygon(shell.toReversed(), hole.toReversed()));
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
});
