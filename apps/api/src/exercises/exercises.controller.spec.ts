import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ExercisesController } from './exercises.controller';
import { ExercisesService } from './exercises.service';
import { SupabaseAuthGuard } from '../auth/supabase-auth.guard';

describe('exercise batch HTTP lookup', () => {
  let app: NestExpressApplication;
  let base: string;
  const getManyByNames = jest.fn(async (names: string[]) => names.map(name => ({ name: name.trim() })));
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [ExercisesController],
      providers: [{ provide: ExercisesService, useValue: { getManyByNames } }],
    }).overrideGuard(SupabaseAuthGuard).useValue({ canActivate: () => true }).compile();
    app = module.createNestApplication<NestExpressApplication>();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true,
      transform: true, transformOptions: { enableImplicitConversion: true } }));
    await app.listen(0, '127.0.0.1');
    base = await app.getUrl();
  });
  afterAll(async () => app.close());

  it.each([1, 20, 21, 37, 50])('preserves %i repeated names through the real Express parser', async count => {
    const names = Array.from({ length: count }, (_, index) => `Curl de bíceps (${index}) & banda`);
    const query = new URLSearchParams();
    names.forEach(name => query.append('name', name));
    const response = await fetch(`${base}/v1/exercises/lookup?${query}`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(names.map(name => ({ name })));
    expect(getManyByNames).toHaveBeenLastCalledWith(names);
  });

  it('returns no lookup values for empty or nested query fields', async () => {
    for (const query of ['', 'name[0]=Plancha', 'name[object][nested]=Plancha']) {
      const response = await fetch(`${base}/v1/exercises/lookup?${query}`);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual([]);
    }
  });
});
