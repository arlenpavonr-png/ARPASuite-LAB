# Plantillas de WhatsApp para Meta

Preparadas el 4-dic-2026. Se crean en WhatsApp Manager → Plantillas de mensajes → Crear, solo con el sí de
Arlen y cuando el número del robot esté conectado (315 187 8378 si se reactiva; si no, una SIM nueva).
El 300 568 3914 no se toca.

## aviso_pasar_a_arlen (aviso a Arlen) — ENVIADA A META el 30-dic-2026

- Categoría: **Utilidad** · Idioma: **Spanish (COL)** (`es_CO`) · Validez: 12 horas (la estándar son 10 minutos)
- Cuenta: **Arpasuite** (id 28084129411190283), la del 301. `cliente_pide_persona` está en OTRA cuenta y no sirve aquí.
- Cuándo: cualquier aviso "Pasar a Arlen" si Arlen no le ha escrito al número del robot en las últimas 24 horas.
  Dentro de las 24 horas sale el texto normal. El correo sale siempre.
- Se prende con la propiedad `PLANTILLA_AVISO_APROBADA` = `SI`, solo cuando Meta la apruebe.

```
Pasar a Arlen: {{1}} espera su respuesta en ARPA Suite.
Motivo: {{2}}.
Último mensaje: "{{3}}"
Para contestarle, abra wa.me/{{4}} desde su celular.
```

Datos: nombre, motivo, último mensaje (máximo 200 letras) y número. Los ejemplos enviados a Meta son inventados.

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
