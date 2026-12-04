# Plantillas de WhatsApp para Meta (borrador, NO enviadas a Meta)

Preparadas el 4-dic-2026. Se crean en WhatsApp Manager → Plantillas de mensajes → Crear, solo con el sí de
Arlen y cuando el número del robot esté conectado (315 187 8378 si se reactiva; si no, una SIM nueva).
El 300 568 3914 no se toca.

## cliente_pide_persona (aviso a Arlen)

- Categoría: **Utilidad** · Idioma: **Spanish (COL)** (`es_CO`)
- Para: el WhatsApp personal de Arlen.
- Cuándo: el cliente pide hablar con una persona. El robot deja de responder en ese chat hasta que Arlen lo
  reactive (escribiendo `#robot` en el chat o con `reactivarChat` en Apps Script).

Texto:

```
Arlen, un cliente pide hablar con usted: {{1}} ({{2}}). Último mensaje: "{{3}}". El asistente dejó de responder en ese chat. Para contestarle: wa.me/{{4}}
```

Ejemplos que pide Meta:

- {{1}} Carolina
- {{2}} +57 300 111 2233
- {{3}} Quiero hablar con una persona, por favor
- {{4}} 573001112233

Notas:

- Hoy el aviso le llega a Arlen por correo. Cuando Meta apruebe esta plantilla, el robot puede mandarla
  además del correo (cambio pendiente, aparte).
- Las otras dos plantillas ya redactadas: `aviso_caso_nuevo` (ver `../agente-whatsapp/plantilla-aviso-arlen.md`
  en la carpeta de Proyectos-ARPA) y `recordatorio_mantenimiento` (en `whatsapp-mantenimientos.gs`, rama
  `agent/whatsapp-mantenimientos`).
