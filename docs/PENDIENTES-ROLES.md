# Roles, tareas y pendientes — Agencia Deseo Digital

Actualizar después de cada envío, respuesta, cita o bloqueo. Evidencia real: ID/mensaje/ejecución, no "parece".

## Roles y límites
- **Juan José:** decide servicios, precios, citas y prioridades. Aprueba ofertas sensibles.
- **Asistente/EH:** identifica contacto y segmento, usa el catálogo, envía/responde, agenda por WhatsApp, registra y reporta. No inventa precios ni promesas; escala lo ambiguo.
- **n8n:** flujos saliente/entrante/seguimientos; estados, reintentos y anti-duplicado. No reemplaza la decisión comercial.
- **CRM:** historial, seguimientos y tareas. Fuente de verdad cuando los envíos pasan por CRM/n8n; los envíos directos por API quedan en OpenWA y no sincronizan.

## Estados
- `Pendiente`: tiene siguiente acción y responsable.
- `En curso`: acción ejecutándose.
- `Bloqueado`: falta dato, permiso o decisión.
- `Hecho`: con evidencia real.
- `Mejorable`: fricción, duplicación o coste que se puede reducir.
- `Descartado`: decidido y con motivo.

Sin siguiente acción no es "pendiente": es "a decidir".

## Tareas actuales
| # | Tarea | Rol | Estado | Siguiente acción | Evidencia |
|---|---|---|---|---|---|
| 1 | Corregir números de LEJP y remodelaencasa | Juan/Asistente | Pendiente | Validar números y reenviar | respuesta OpenWA / error |
| 2 | Seguimiento 17 WPC + 8 fabricas | n8n | En curso | D+1/D+7; no duplicar | tabla seguimientos / ejecuciones |
| 3 | Enrutar envíos por CRM/n8n y sincronizar los directos | Asistente | En curso | Próximos por CRM/n8n; sincronizar 25 directos si se quiere histórico completo | conversation_messages + crmSalientesFixedV2 |
| 4 | Configurar catálogo en asistente | Asistente | Pendiente | 3 paquetes + 13 servicios para respuestas | prompt/knowledge base |
| 5 | Portfolio: casos/testimonios reales, WhatsApp, deploy/dominio | Juan/Asistente | Mejorable | Reemplazar demos y verificar enlace | site/src/data/site.ts |
| 6 | Decidir flujo IA interno vGiw | Juan | Pendiente | No activar sin definir alcance; no es cliente-facing | workflow active=0 |
| 7 | Validar/cancelar 3 seguimientos de Juan José | Asistente | Pendiente | ¿Prueba o cancelar? | seguimientos ids 12-14 |
| 8 | Deploy del patch y verificación | Asistente | Hecho | Deploy + curl 200 | dpl_CMhQ5mSSzMiwhn5MYXUG2fB6Lz9w / crmadd.vercel.app |

## Mejorables
- Un solo historial para entrante/saliente (CRM/n8n).
- No responder auto-replies; deduplicar por teléfono.
- No precios sin autorización.
- Segmento WPC/Fabrica/Hotel en cada contacto.
- Una sola fuente de seguimiento; no clones de flujos.

## Revisión semanal
- Pendientes bloqueados y a decidir.
- D+1/D+7 vencidos y respuestas sin atender.
- Duplicados/recordatorios repetidos.
- Tareas "Hecho" sin evidencia.
