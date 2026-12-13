import { ConfigService } from '@nestjs/config';
import { ExercisesService } from './exercises.service';
import { FEATURED_EXERCISES } from '../domain/exercise-catalog';
import { SupabaseRepository, type ExerciseCatalogRow } from '../supabase/supabase.repository';
import { CATALOG_MEDIA } from './exercise-media.generated';

describe('exercise demonstrations', () => {
  const repository = {
    findExerciseCatalogEntryByName: jest.fn(), findExerciseCatalogEntriesByNames: jest.fn(),
    getExerciseCatalogEntry: jest.fn(), searchExerciseCatalog: jest.fn(),
  };
  let config: ConfigService;
  let service: ExercisesService;
  beforeEach(() => {
    jest.resetAllMocks();
    repository.findExerciseCatalogEntryByName.mockResolvedValue(null);
    repository.findExerciseCatalogEntriesByNames.mockResolvedValue([]);
    config = new ConfigService({ RENDER_EXTERNAL_URL: 'https://rankingup.example.test' });
    service = new ExercisesService(repository as unknown as SupabaseRepository, config);
  });

  it('returns exact GIFs, attribution and original equipment/instructions for every planner exercise', async () => {
    const results = await service.getManyByNames(FEATURED_EXERCISES.map(item => item.name));
    expect(results).toHaveLength(FEATURED_EXERCISES.length);
    for (const exercise of FEATURED_EXERCISES) {
      const detail = results.find(item => item.name === exercise.name)!;
      expect(detail.gifUrl).toMatch(/^https:\/\/.+\.gif$/i);
      expect(detail.thumbnailUrl).toBeTruthy();
      expect(detail.attribution).toBeTruthy();
      expect(detail.equipment).toBe(exercise.equipment);
      expect(detail.instructions).toBe(exercise.instructions);
      expect(await service.getByName(exercise.name)).toEqual(detail);
      expect(await service.getById(detail.id)).toEqual(detail);
    }
    expect(results.find(item => item.name === 'Plancha')?.gifUrl).toBe('https://rankingup.example.test/exercise-demos/forearm-plank.gif');
  });

  it('repairs absent media fields for a known catalog id, without replacing its guide', async () => {
    const [id, media] = Object.entries(CATALOG_MEDIA)[0];
    const row: ExerciseCatalogRow = {
      id, name: 'catalog test', body_part: 'chest', equipment: 'body weight', target: 'pectorals',
      muscle_group: 'Pecho', secondary_muscles: [], instructions_es: 'Guía original', instructions_en: null,
      steps_es: ['Paso original'], steps_en: [], image_path: null, gif_path: null, attribution: null,
    };
    repository.getExerciseCatalogEntry.mockResolvedValue(row);
    repository.searchExerciseCatalog.mockResolvedValue({ items: [row], total: 1 });
    const detail = await service.getById(id);
    expect(detail.gifUrl).toBe(`https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/${media.gifPath}`);
    expect(detail.steps).toEqual(['Paso original']);
    expect(detail.attribution).toBe(media.attribution);
    expect((await service.search({})).items[0].gifUrl).toBe(detail.gifUrl);
  });

  it('honors independent hosting for authored and third-party media', async () => {
    config.set('EXERCISE_ORIGINAL_MEDIA_BASE_URL', 'https://original.example.test/demos/');
    config.set('EXERCISE_MEDIA_BASE_URL', 'https://licensed.example.test/catalog/');
    expect((await service.getByName('Plancha'))?.gifUrl).toBe('https://original.example.test/demos/forearm-plank.gif');
    expect((await service.getByName('Press de Banca'))?.gifUrl).toMatch(/^https:\/\/licensed.example.test\/catalog\//);
  });

  it('never assigns a demonstration to an unknown or partial exercise name', async () => {
    expect(await service.getByName('Press')).toBeNull();
    expect(await service.getByName('Movimiento inventado')).toBeNull();
    expect(await service.getManyByNames(['Press', 'Movimiento inventado'])).toEqual([]);
  });
});
