import manifest from '../../assets/data/exercise-media.json';
import { BUNDLED_EXERCISE_MEDIA } from '../constants/bundledExerciseMedia';
import { normalizeExerciseName } from '../constants/exerciseAliases';

export type ExerciseMediaEntry = { id: string; name: string; gifPath: string; imagePath: string; attribution: string; kind: string };
type Recording = { author: string; url: string; license?: string; licenseUrl?: string; changes?: string; notice?: string };
export type ExerciseMediaCandidate = { key: string; source: number | { uri: string }; kind: 'gif' | 'thumbnail' };
export const CATALOG_MEDIA_ORIGINS = [
  'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main',
  'https://cdn.jsdelivr.net/gh/hasaneyldrm/exercises-dataset@main',
] as const;
const byName = new Map<string, ExerciseMediaEntry>();
const byGifPath = new Map<string, ExerciseMediaEntry>();
for (const entry of manifest.entries) {
  const key = normalizeExerciseName(entry.name);
  if (!byName.has(key)) byName.set(key, entry);
  if (entry.kind === 'catalog') byGifPath.set(entry.gifPath, entry);
}
const featured: Record<string, ExerciseMediaEntry> = manifest.featured;
const recordings: Record<string, Recording> = manifest.recordings;

export function getExerciseRecording(name: string): Recording | undefined {
  return recordings[normalizeExerciseName(name)];
}

export function getExerciseMediaEntry(name: string): ExerciseMediaEntry | undefined {
  const key = normalizeExerciseName(name);
  return featured[key] ?? byName.get(key);
}

export function mediaLinksForName(name: string, apiBaseUrl: string) {
  const entry = getExerciseMediaEntry(name);
  if (!entry) return undefined;
  if (entry.kind === 'recorded') return { attribution: entry.attribution };
  const base = entry.kind === 'catalog' ? CATALOG_MEDIA_ORIGINS[0] : `${apiBaseUrl.replace(/\/+$/, '')}/exercise-demos`;
  return { gifUrl: `${base}/${entry.gifPath}`, thumbnailUrl: `${base}/${entry.imagePath}`, attribution: entry.attribution };
}

export function exerciseMediaCandidates({ name, gifUrl, thumbnailUrl, compact = false, apiBaseUrl = '' }: {
  name: string; gifUrl?: string | null; thumbnailUrl?: string | null; compact?: boolean; apiBaseUrl?: string;
}): ExerciseMediaCandidate[] {
  const entry = getExerciseMediaEntry(name);
  const bundled = BUNDLED_EXERCISE_MEDIA[normalizeExerciseName(name)];
  const gifs: ExerciseMediaCandidate[] = [], thumbnails: ExerciseMediaCandidate[] = [];
  const addUrl = (list: ExerciseMediaCandidate[], uri: string | null | undefined, kind: ExerciseMediaCandidate['kind']) => {
    if (uri && /^https?:\/\//.test(uri)) list.push({ key: uri, source: { uri }, kind });
  };
  if (bundled) {
    gifs.push({ key: `bundled:${name}:gif`, source: bundled.gif, kind: 'gif' });
    thumbnails.push({ key: `bundled:${name}:thumbnail`, source: bundled.thumbnail, kind: 'thumbnail' });
  }
  // Bundled clips also keep an older API response from overriding reviewed media.
  if (!bundled) addUrl(gifs, gifUrl, 'gif');
  if (entry?.kind !== 'recorded') addUrl(thumbnails, thumbnailUrl, 'thumbnail');
  if (entry?.kind === 'catalog') {
    // Preserve a supplied variant when duplicate catalog names exist.
    const suppliedPath = gifUrl?.split('?')[0].match(/\/(videos\/[^/]+)$/)?.[1];
    const supplied = suppliedPath ? byGifPath.get(suppliedPath) : undefined;
    const exact = supplied && normalizeExerciseName(supplied.name) === normalizeExerciseName(entry.name) ? supplied : undefined;
    for (const origin of CATALOG_MEDIA_ORIGINS) {
      addUrl(gifs, `${origin}/${(exact ?? entry).gifPath}`, 'gif');
      addUrl(thumbnails, `${origin}/${(exact ?? entry).imagePath}`, 'thumbnail');
    }
  } else if (entry?.kind === 'original' && apiBaseUrl) {
    const links = mediaLinksForName(name, apiBaseUrl)!;
    addUrl(gifs, links.gifUrl, 'gif'); addUrl(thumbnails, links.thumbnailUrl, 'thumbnail');
  }
  const ordered = compact ? [...thumbnails, ...gifs] : [...gifs, ...thumbnails];
  return ordered.filter((item, index) => ordered.findIndex(other => other.key === item.key) === index);
}
