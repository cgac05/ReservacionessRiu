# Tareas de implementación — Reservaciones Riu

Desglose derivado de las fases de `plan.md` (el plan no incluía un `tasks.md` previo).

- [x] Fase 0: aplicación Express, configuración por entorno, MongoClient único, layout EJS y assets de npm.
- [x] Fase 1: validadores `$jsonSchema`, índices, inicialización, datos de demostración y comando de verificación del validador.
- [x] Fase 2: alta y listados de tipos de habitación y habitaciones.
- [x] Fase 3: alta de clientes, unicidad de correo y búsqueda por email.
- [x] Fase 4: disponibilidad por rangos UTC y casos frontera.
- [x] Fase 5: cálculo con Decimal128/centavos, snapshots, ObjectId y alta de reservación.
- [x] Fase 6: consulta agregada, lista blanca de filtros y paginación.
- [x] Fase 7: edición, transiciones de estado, cancelación, penalización y registro de reembolso.
- [x] Fase 8: pagos en colección propia con actualización condicional de acumulados.
- [x] Fase 9: login de demostración, escape EJS, manejo central de errores y guía manual.
- [ ] Ejecutar `npm install`, `npm run db:init` y `npm run db:verify` contra una instancia MongoDB disponible.
- [ ] Completar el recorrido manual de `quickstart.md` sobre la aplicación ejecutándose.

## Reglas resueltas

- Login escolar fijo: `admin` / `riu2026`; no existe colección de usuarios.
- Las fechas se pueden editar con pagos; el nuevo total usa la tarifa snapshot y no puede ser menor que los pagos recibidos.
- Cancelación: 25% de penalización desde 7 días antes; 50% desde 24 horas y antes de 7 días; 100% de penalización si faltan menos de 24 horas.
- El reembolso se redondea al centavo más cercano con mitades hacia arriba. El sistema registra el reembolso; no se conecta a un procesador externo.
- Disponibilidad se serializa por habitación dentro de una sola instancia Node; ese es el modo previsto por el plan.
