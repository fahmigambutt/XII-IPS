import { CATEGORIES, categoryOf, hasAuthenticMemoryContent, isISODate, normalizeMemory } from '../../server/content-model.js';
import { extractYear } from '../utils/dom.js';

const LAYOUT_BY_CATEGORY = Object.freeze({
  everyday: 'cinema-wide',
  activities: 'editorial-split',
  unforgettable: 'monument-rail',
  random: 'contact-sheet',
  journey: 'chronicle-rail',
  final: 'coda-stage',
});

export function selectMemories(content) {
  return (content?.memories || [])
    .filter((m) => m?.published !== false && hasAuthenticMemoryContent(m))
    .map((m, idx) => ({
      ...normalizeMemory(m),
      serial: idx + 1,
      displayTitle: String(m.title || m.caption || '').trim() || `Dokumentasi #${String(idx + 1).padStart(2, '0')}`,
      categoryMeta: categoryOf(m.category),
      year: extractYear(m.date),
      hasVisual: Boolean(m.photo || m.thumb || m.video),
    }))
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0) || a.serial - b.serial);
}

export function selectFeaturedMemory(memories) {
  if (!memories.length) return null;
  return (
    memories.find((m) => m.featured && m.hasVisual) ||
    memories.find((m) => m.featured) ||
    memories.find((m) => m.hasVisual) ||
    memories[0]
  );
}

/**
 * Builds streaming collection rails ONLY for categories backed by real memories.
 * Never fabricates empty categories just to fill space.
 */
export function selectCollections(memories) {
  if (!memories.length) return [];
  const collections = [];
  const featuredItems = memories.filter((m) => m.featured);
  if (featuredItems.length >= 2) {
    collections.push({
      id: 'featured',
      label: 'Featured Memories',
      short: 'Featured',
      note: 'Sorotan dokumentasi pilihan kelas.',
      layout: 'feature-rail',
      items: featuredItems,
    });
  }
  for (const cat of CATEGORIES) {
    const items = memories.filter((m) => m.category === cat.id);
    if (!items.length) continue;
    collections.push({
      id: cat.id,
      label: cat.label,
      short: cat.short,
      note: cat.note,
      layout: LAYOUT_BY_CATEGORY[cat.id] || 'cinema-wide',
      items,
    });
  }
  return collections;
}

export function selectAvailableYears(memories) {
  const years = new Set();
  for (const m of memories) if (m.year) years.add(m.year);
  return [...years].sort((a, b) => b.localeCompare(a));
}

export function filterAndSortMemories(memories, filters = {}, students = []) {
  const query = String(filters.query || '').trim().toLowerCase();
  const category = filters.category || 'all';
  const year = filters.year || 'all';
  const mediaType = filters.mediaType || 'all';
  const personId = Number(filters.personId) || 0;
  const sort = filters.sort || 'curated';

  const studentMap = new Map((students || []).map((s) => [Number(s.id), String(s.name || '').toLowerCase()]));

  const filtered = memories.filter((m) => {
    if (category === 'featured' && !m.featured) return false;
    if (category !== 'all' && category !== 'featured' && m.category !== category) return false;
    if (year !== 'all' && m.year !== year) return false;
    if (mediaType !== 'all' && m.type !== mediaType) return false;
    if (personId && !m.people.includes(personId)) return false;
    if (!query) return true;
    const peopleNames = m.people.map((id) => studentMap.get(id) || '').join(' ');
    const haystack = `${m.displayTitle} ${m.caption} ${m.description} ${m.categoryMeta.label} ${m.date} ${peopleNames}`.toLowerCase();
    return haystack.includes(query);
  });

  const sorted = [...filtered];
  if (sort === 'newest') {
    sorted.sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.serial - b.serial);
  } else if (sort === 'oldest') {
    sorted.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.serial - b.serial);
  } else if (sort === 'title') {
    sorted.sort((a, b) => a.displayTitle.localeCompare(b.displayTitle, 'id'));
  }
  return sorted;
}

/** Chronological timeline strictly from verified ISO YYYY-MM-DD dates. */
export function selectTimeline(memories) {
  return memories
    .filter((m) => isISODate(m.date))
    .sort((a, b) => a.date.localeCompare(b.date) || a.serial - b.serial);
}

/**
 * Relationship graph strictly derived from factual data (`memory.people` tags).
 * Returns null if no student-memory links have been tagged yet.
 */
export function selectRelationshipGraph(memories, students = []) {
  const taggedMemories = memories.filter((m) => Array.isArray(m.people) && m.people.length > 0);
  if (!taggedMemories.length) return null;

  const studentCounts = new Map();
  const coOccurrences = new Map();

  for (const m of taggedMemories) {
    for (const id of m.people) {
      studentCounts.set(id, (studentCounts.get(id) || 0) + 1);
    }
    for (let i = 0; i < m.people.length; i++) {
      for (let j = i + 1; j < m.people.length; j++) {
        const a = Math.min(m.people[i], m.people[j]);
        const b = Math.max(m.people[i], m.people[j]);
        const key = `${a}-${b}`;
        coOccurrences.set(key, (coOccurrences.get(key) || 0) + 1);
      }
    }
  }

  const nodes = [...studentCounts.entries()]
    .map(([id, count]) => {
      const student = students.find((s) => Number(s.id) === id);
      return student ? { id, name: student.name, photo: student.photo, count } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.count - a.count || a.id - b.id);

  const edges = [...coOccurrences.entries()].map(([key, weight]) => {
    const [source, target] = key.split('-').map(Number);
    return { source, target, weight };
  });

  return { nodes, edges, taggedCount: taggedMemories.length };
}

export function selectRelatedMemories(memories, current, limit = 6) {
  if (!current) return [];
  const sharedPeople = new Set(current.people || []);
  return memories
    .filter((m) => m.id !== current.id)
    .map((m) => {
      let score = 0;
      if (m.category === current.category) score += 3;
      if (m.year && m.year === current.year) score += 2;
      for (const p of m.people || []) if (sharedPeople.has(p)) score += 4;
      return { memory: m, score };
    })
    .sort((a, b) => b.score - a.score || a.memory.serial - b.memory.serial)
    .slice(0, limit)
    .map((entry) => entry.memory);
}

export function pickRandomMemory(memories, excludeId = '') {
  if (!memories.length) return null;
  const pool = memories.length > 1 && excludeId ? memories.filter((m) => m.id !== excludeId) : memories;
  return pool[Math.floor(Math.random() * pool.length)] || memories[0];
}

export function selectPlayableReel(memories) {
  const videos = memories.filter((m) => m.type === 'video' && m.video);
  const photos = memories.filter((m) => Boolean(m.photo || m.thumb));
  return {
    videos,
    photos,
    combined: [...videos, ...photos.filter((p) => !videos.some((v) => v.id === p.id))],
  };
}
