# Demostraciones de ejercicios · RankingUp 1.4.3

## Resultado

- Los 1.324 registros del catálogo tienen un GIF animado asociado. La auditoría HTTP completa del 13-12-2026 validó estructura, al menos dos fotogramas y duración positiva en todos ellos: 1.324 correctos, cero fallos.
- Las 37 opciones del planificador tienen una demostración exacta. Se mantienen instrucciones y equipamiento de la variante original, sin emparejar nombres parciales.
- Diez variantes incorporan GIF esquemáticos originales, incluidos en el APK y servidos por `/exercise-demos/` para versiones anteriores. Zancadas se enlaza con su demostración exacta del catálogo.
- La ficha muestra el movimiento, pasos y atribución. Se puede ampliar y, en Android/iOS, pausar/reanudar. Las rutinas ofrecen «Ver demostración» antes de iniciar el entrenamiento.
- Se precargan los GIF de la rutina en caché de disco. El visor intenta el archivo alternativo del mismo ejercicio, distingue una imagen fija de una animación y permite reintentar. El vencimiento de carga evita indicadores de espera indefinidos.
- Las animaciones nativas se detienen cuando la pantalla pierde el foco, la app va al fondo o se abre la demostración ampliada.

Las diez demostraciones propias son esquemas de movimiento, no vídeos de una persona. La plancha representa una postura isométrica con respiración, no repeticiones de flexión. Los demás GIF siguen dependiendo de la descarga o caché del proveedor externo y conservan sus derechos y atribución.

## Comprobaciones

- Cliente: 32 pruebas aprobadas. API: 320 pruebas aprobadas en 41 suites, más seis casos HTTP añadidos para la consulta por lote.
- TypeScript de app/API, compilación de API y comprobación de manifiestos correctas. Expo Doctor: 18/18.
- Exportación Android correcta, incluyendo los diez GIF y sus miniaturas.
- Planificador: 7.200 entradas, 7.194 planes, seis rechazos por capacidad; 83.413 decisiones sin falta de guía o animación ni incumplimientos de las reglas auditadas.
- Revisión con React Native Web: diez GIF locales, GIF del catálogo, pasos, tema claro/oscuro, ampliación/cierre, recuperación de URL fallida, estado de imagen fija y reintento, apertura desde las tarjetas reales de una rutina.
- Se corrigió también un fallo real de Express/qs: más de 20 parámetros `name=` pasaban a ser un objeto y rompían la consulta por lote. El endpoint lee los valores planos conservando su contrato de hasta 50 nombres. Pruebas HTTP con 1, 20, 21, 37 y 50 nombres, más campos vacíos/anidados.

Los resultados automatizados y la vista web no sustituyen la prueba física de reproducción, pausa y caché con el APK instalado. No había un teléfono conectado para esa comprobación.

## Publicación

- Cambios de app/API: `56bc8265cc2b055dbb8fb6a9fa1eacb9465c91ac`.
- Corrección del lote, solo API: `247b8e12e9b141a6219961130608f22aecb08b3e`.
- Android: versión 1.4.3, versionCode 9, perfil preview APK, misma clave de firma remota. [Build iniciada](https://expo.dev/accounts/brunobrm/projects/rankingup/builds/bbd7db2d-74f6-42d4-a474-42f9bb31a0d3) con `--no-wait`; no se espera ni se certifica aquí su compilación final.
- API: despliegue `dep-dcf101i9lscs73fctljg`, estado `live`, con el commit de corrección del lote. Prueba autenticada sobre producción aprobada: 37 fichas del planificador con GIF, instrucciones y atribución; los diez GIF propios son animados y sus bytes coinciden con los incluidos en el APK, y las diez miniaturas responden HTTP 200. `/health` responde 200. Cuenta temporal cerrada y eliminada al terminar. Sin errores nuevos de aplicación en los registros desde el despliegue hasta la comprobación.

Para reproducir y mantener la cobertura: `pnpm media:sync`, `pnpm media:check`, `pnpm audit:media` y `pnpm audit:planner`. CI comprueba manifiestos y pruebas del cliente en cada cambio. El informe HTTP detallado está en `artifacts/exercise-media-audit/catalog.json` (artefacto local ignorado).
