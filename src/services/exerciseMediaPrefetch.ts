import { Image } from 'expo-image';
import { appEnv } from '../config/env';
import { exerciseMediaCandidates } from './exerciseMediaSources';

export async function prefetchExerciseDemonstrations(names: string[]) {
  const urls = [...new Set(names.slice(0, 50).flatMap(name => {
    const candidate = exerciseMediaCandidates({ name, apiBaseUrl: appEnv.apiProxyUrl }).find(item => item.kind === 'gif');
    return candidate && typeof candidate.source !== 'number' ? [candidate.source.uri] : [];
  }))];
  if (urls.length) await Image.prefetch(urls, { cachePolicy: 'disk' });
}
