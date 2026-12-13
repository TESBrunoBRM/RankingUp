const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { inspectGif } = require('../scripts/lib/gif.cjs');
const { loadExerciseModules } = require('./helpers/loadExerciseModules.cjs');
const data = require('../apps/api/data/exercises.es-en.json');
const guides = require('../assets/data/exercise-guides.json');
const originals = require('../apps/api/data/original-exercise-media.json');
const { exerciseMediaCandidates, getExerciseMediaEntry, getExerciseRecording } = loadExerciseModules()('src/services/exerciseMediaSources.ts');

test('every catalog and planner exercise has an exact animated source before any static thumbnail', () => {
  for (const exercise of [...data, ...guides]) {
    const sources = exerciseMediaCandidates({ name: exercise.name, apiBaseUrl: 'https://api.example.test' });
    assert.ok(sources.length, exercise.name);
    assert.equal(sources[0].kind, 'gif', exercise.name);
    assert.ok(getExerciseMediaEntry(exercise.name).attribution, exercise.name);
    const firstThumbnail = sources.findIndex(source => source.kind === 'thumbnail');
    assert.ok(sources.slice(0, firstThumbnail).every(source => source.kind === 'gif'), exercise.name);
  }
});

test('authored GIFs are animated, bundled offline, and identical to the public API copy', () => {
  for (const exercise of originals) {
    const gif = readFileSync(path.join(__dirname, `../assets/exercise-demos/${exercise.slug}.gif`));
    const publicGif = readFileSync(path.join(__dirname, `../apps/api/public/exercise-demos/${exercise.slug}.gif`));
    const metadata = inspectGif(gif);
    // Isometric plank keeps the body still; repeated breathing frames may merge.
    assert.ok(metadata.frames >= 2, exercise.name);
    assert.ok(metadata.durationMs >= 3000, exercise.name);
    assert.equal(metadata.width, 420);
    assert.equal(gif.compare(publicGif), 0);
    assert.equal(typeof exerciseMediaCandidates({ name: exercise.name })[0].source, 'number');
  }
});

test('recorded GIFs stay ahead of older server illustrations and all ten variants have a recording', () => {
  const legacyUrl = 'https://api.example.test/exercise-demos/old.gif';
  const recordedGifs = [];
  for (const { name } of originals) {
    const recording = getExerciseRecording(name);
    assert.ok(recording?.author && recording.url, name);
    const entry = getExerciseMediaEntry(name);
    if (entry.kind !== 'recorded') {
      assert.equal(new URL(recording.url).hostname, 'www.youtube.com', name);
      continue;
    }
    recordedGifs.push(name);
    assert.match(recording.licenseUrl, /^https:\/\//, name);
    assert.ok(recording.changes, name);
    const gif = readFileSync(path.join(__dirname, '../assets/exercise-demos', entry.gifPath));
    assert.ok(inspectGif(gif).frames >= 20, name);
    const sources = exerciseMediaCandidates({ name, gifUrl: legacyUrl, thumbnailUrl: legacyUrl });
    assert.equal(sources[0].kind, 'gif', name);
    assert.equal(typeof sources[0].source, 'number', name);
    assert.ok(sources.every(source => typeof source.source === 'number'), name);
  }
  assert.deepEqual(recordedGifs.sort(), ['Plancha', 'Press Militar', 'Sentadilla sin equipo']);
});

test('an unavailable supplied URL has two exact same-exercise remote alternatives before the thumbnail', () => {
  const sources = exerciseMediaCandidates({ name: 'Press de Banca', gifUrl: 'https://broken.test/demo.gif', thumbnailUrl: 'https://broken.test/demo.jpg' });
  assert.equal(sources[0].key, 'https://broken.test/demo.gif');
  assert.match(sources[1].key, /raw.githubusercontent.com/);
  assert.match(sources[2].key, /cdn.jsdelivr.net/);
  assert.equal(new URL(sources[1].key).pathname.split('/').pop(), new URL(sources[2].key).pathname.split('/').pop());
  assert.ok(sources.slice(0, 3).every(source => source.kind === 'gif'));
  assert.equal(sources[3].kind, 'thumbnail');
});

test('compact previews use stills first, unknown names never receive a partial-name demo', () => {
  assert.equal(exerciseMediaCandidates({ name: 'Plancha', compact: true })[0].kind, 'thumbnail');
  assert.equal(exerciseMediaCandidates({ name: 'Press' }).length, 0);
  assert.equal(exerciseMediaCandidates({ name: 'Banca' }).length, 0);
  assert.equal(exerciseMediaCandidates({ name: 'Otro movimiento' }).length, 0);
});

test('a supplied duplicate-name variant keeps the same filename on fallback', () => {
  const second = data.find((row, index) => data.findIndex(other => other.name === row.name) < index);
  assert.ok(second);
  const supplied = 'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/' + second.gif;
  const sources = exerciseMediaCandidates({ name: second.name, gifUrl: supplied });
  assert.ok(sources.filter(source => source.kind === 'gif').every(source => source.key.endsWith('/' + second.gif)));
});

test('a single-frame image, invalid data and a truncated GIF do not pass the animation audit', () => {
  assert.throws(() => inspectGif(Buffer.from('not a GIF')));
  assert.throws(() => inspectGif(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')));
  const original = readFileSync(path.join(__dirname, '../assets/exercise-demos/bodyweight-squat.gif'));
  assert.throws(() => inspectGif(original.subarray(0, original.length - 1)));
});

test('prefetch downloads GIFs only, deduplicates requests and skips bundled originals', async () => {
  const calls = [];
  const load = loadExerciseModules({
    'expo-image': { Image: { prefetch: async (...args) => { calls.push(args); return true; } } },
    '../config/env': { appEnv: { apiProxyUrl: 'https://api.example.test' } },
  });
  await load('src/services/exerciseMediaPrefetch.ts').prefetchExerciseDemonstrations(['Flexiones pica', 'Press de Banca', 'Press de Banca', 'Unknown']);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].length, 1);
  assert.match(calls[0][0][0], /\.gif$/);
  assert.equal(calls[0][1].cachePolicy, 'disk');
});
