import type { NestExpressApplication } from '@nestjs/platform-express';
import { static as serveStatic } from 'express';
import { join } from 'path';

// Only authored public teaching assets live here. No account data, uploads,
// credentials or directory index are exposed by this route.
export function configureExerciseMediaWeb(app: NestExpressApplication) {
  app.use('/exercise-demos', serveStatic(join(__dirname, '..', '..', 'public', 'exercise-demos'), {
    index: false, dotfiles: 'deny', fallthrough: false, maxAge: '1d',
    setHeaders: response => response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'),
  }));
}
