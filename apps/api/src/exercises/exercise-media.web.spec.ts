import express from 'express';
import type { Server } from 'http';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureExerciseMediaWeb } from './exercise-media.web';

describe('authored demonstration hosting', () => {
  let server: Server;
  let base: string;
  beforeAll(async () => {
    const app = express();
    configureExerciseMediaWeb(app as unknown as NestExpressApplication);
    server = await new Promise<Server>(resolve => {
      const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
    });
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}/exercise-demos`;
  });
  afterAll(async () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())));

  it('serves a real GIF anonymously with cache and cross-origin image headers', async () => {
    const response = await fetch(`${base}/forearm-plank.gif`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/gif');
    expect(response.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect(response.headers.get('cache-control')).toContain('max-age=86400');
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(bytes.subarray(0, 6).toString()).toBe('GIF89a');
    expect(bytes.length).toBeGreaterThan(1000);
  });

  it('does not list directories or serve absent files', async () => {
    expect((await fetch(`${base}/`)).status).toBe(404);
    expect((await fetch(`${base}/missing.gif`)).status).toBe(404);
  });
});
