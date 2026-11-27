import test from 'node:test';
import assert from 'node:assert/strict';
import { isISODate, normalizeContent, publicContent } from '../server/content-model.js';
import { createSeed } from '../server/seed.js';
import {
  filterAndSortMemories,
  selectCollections,
  selectFeaturedMemory,
  selectRelationshipGraph,
  selectMemories,
  selectTimeline,
} from '../src/data/selectors.js';

const SAMPLE_IMG = '/uploads/11111111-2222-3333-4444-555555555555.webp';
const SAMPLE_VID = '/uploads/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.mp4';

test('content-model: strips legacy blank seed stubs while preserving authentic memories and filtering drafts', () => {
  const legacy = {
    ...createSeed(),
    memories: [
      { id: 'memory-1', page: 4, photo: '', caption: '', date: '', alt: '', position: '50% 50%', order: 0 },
      { id: 'memory-2', page: 4, photo: SAMPLE_IMG, caption: 'Foto kelas asli', date: '2026-08-17', position: '50% 40%', order: 1 },
      { id: 'mem-draft', title: 'Draft privat', photo: SAMPLE_IMG, published: false },
    ],
  };
  const normalized = normalizeContent(legacy);
  assert.equal(normalized.memories.length, 2);
  assert.equal(normalized.memories[0].id, 'memory-2');
  assert.equal(normalized.memories[0].title, 'Foto kelas asli');

  const pub = publicContent(normalized);
  assert.equal(pub.memories.length, 1);
  assert.equal(pub.memories[0].id, 'memory-2');
});

test('selectors: discovery search, category collections, verified ISO timeline, and factual relationship graph', () => {
  const seed = createSeed();
  assert.equal(isISODate('2026-02-29'), false);
  assert.equal(isISODate('2026-05-20'), true);

  const raw = normalizeContent({
    ...seed,
    memories: [
      { id: 'm1', title: 'Upacara Hari Senin', category: 'activities', photo: SAMPLE_IMG, date: '2026-05-20', featured: true, people: [1, 8], order: 0 },
      { id: 'm2', title: 'Latihan Drama Kelas', category: 'unforgettable', video: SAMPLE_VID, photo: SAMPLE_IMG, date: '2026-03-10', featured: true, people: [8, 32], order: 1 },
      { id: 'm3', title: 'Sore Tanpa Tanggal Pasti', category: 'random', photo: SAMPLE_IMG, date: 'Semester Ganjil', people: [], order: 2 },
    ],
  });

  const memories = selectMemories(raw);
  assert.equal(memories.length, 3);
  assert.equal(selectFeaturedMemory(memories).id, 'm1');

  const collections = selectCollections(memories);
  assert.deepEqual(collections.map((c) => c.id), ['featured', 'activities', 'unforgettable', 'random']);

  const byStudentName = filterAndSortMemories(memories, { query: 'fahmi' }, seed.students);
  assert.deepEqual(byStudentName.map((m) => m.id), ['m1', 'm2']);

  const byVideo = filterAndSortMemories(memories, { mediaType: 'video' }, seed.students);
  assert.deepEqual(byVideo.map((m) => m.id), ['m2']);

  // Timeline strictly includes verified ISO dates only, sorted chronologically
  const timeline = selectTimeline(memories);
  assert.deepEqual(timeline.map((m) => m.id), ['m2', 'm1']);

  // Relationship graph strictly reflects tagged students (1, 8, 32)
  const graph = selectRelationshipGraph(memories, seed.students);
  assert.ok(graph);
  assert.equal(graph.taggedCount, 2);
  assert.equal(graph.nodes[0].id, 8);
  assert.equal(graph.edges.length, 2);
});
