# Cómo está construida la app de reservas

Diagramas de app.nataliavasquez.com. Si un cambio altera lo que muestran, actualizarlos en el mismo PR.
Los pasos de cada tema están en [deploy.md](deploy.md) y [backups.md](backups.md).

## 1. En producción

Todo corre en un servidor pequeño de DigitalOcean (1 GB). Solo Caddy recibe conexiones de afuera; la app, la API y la base de datos están en una red interna sin salida a internet.

```mermaid
flowchart LR
  equipo(["Equipo del estudio<br/>celular o computador"])
  clienta(["Clienta<br/>con enlace de encuesta"])
  dns["Cloudflare<br/>solo dirige el dominio"]
  alertas["DigitalOcean<br/>alertas de caída y costo"]
  mac["Mac del estudio<br/>copia diaria"]
  icloud[("iCloud Drive<br/>copias cifradas")]

  subgraph servidor["Servidor en DigitalOcean"]
    caddy["Caddy<br/>HTTPS"]
    subgraph interna["Red interna, sin internet"]
      web["Web<br/>Next.js"]
      api["API<br/>NestJS"]
      db[("PostgreSQL")]
    end
  end

  equipo --> caddy
  clienta --> caddy
  dns -.->|"indica la dirección"| caddy
  caddy -->|"páginas"| web
  caddy -->|"/api"| api
  api -->|"lee y guarda"| db
  alertas -->|"revisa cada minuto"| caddy
  mac -->|"pide la copia por SSH"| db
  mac -->|"la guarda cifrada"| icloud
```

- La copia se hace solo cuando el Mac está encendido y con internet. Avisa en el Mac si falla o si pasan dos días sin copia.
- La clave que abre las copias no está en el Mac ni en el servidor: sin ella no se pueden recuperar.
- La página pública (nataliavasquez.com) es otro proyecto y no entra a la base de datos. Cuando se construye lee la lista
  de servicios y precios en `GET /api/services/web`: solo los activos marcados «Mostrar en la página web». Así los precios
  se cambian en un solo lugar, la app.

## 2. De un cambio a la app publicada

A diferencia de la página, **aceptar un PR no publica nada**: se publica a mano desde el Mac. GitHub construye y envía
las imágenes, así que no depende de la subida del internet del estudio; el Mac hace la copia y da la orden de iniciar.
La llave de GitHub en el servidor solo puede cargar imágenes.

```mermaid
flowchart TD
  rama["Rama nueva y PR"]

  subgraph ci["GitHub Actions, a la vez"]
    codigo["lint-and-build<br/>seguridad, construcción,<br/>estilo y pruebas"]
    imagenes["production-images<br/>construye las imágenes y usa la app<br/>en un navegador, con datos ficticios"]
  end

  ok{"¿Pasaron las dos<br/>y hay visto bueno?"}
  corregir["Corregir en la misma rama"]
  main["Unir a main"]
  construir["deploy/publish.sh<br/>pide a GitHub las imágenes"]
  enviar["GitHub las construye y las<br/>carga en el servidor por SSH"]
  copia{"¿Se hizo la<br/>copia cifrada?"}
  parar["Se detiene:<br/>sigue la versión anterior"]
  migrar["Migraciones de<br/>la base de datos"]
  iniciar["Inicia API, web y Caddy<br/>y confirma que respondan"]

  rama --> codigo --> ok
  rama --> imagenes --> ok
  ok -->|"no"| corregir
  ok -->|"sí"| main
  main -->|"a mano"| construir --> enviar --> copia
  copia -->|"no"| parar
  copia -->|"sí"| migrar --> iniciar
```

La prueba del navegador (`e2e/`) entra, agenda a las 7 p. m., completa la cita, revisa que el ingreso quede en su día y recorre las pantallas, en computador y en celular. Si falla, las capturas quedan en el resultado del CI (`browser-test`).

Para volver atrás se publica la versión anterior. Si el cambio traía una migración, eso no la deshace: hace falta la copia.

## 3. Estados de una cita

```mermaid
stateDiagram-v2
  state "Pendiente" as PENDING
  state "Confirmada" as CONFIRMED
  state "Completada" as COMPLETED
  state "Cancelada" as CANCELLED
  state "No asistió" as NO_SHOW

  [*] --> CONFIRMED: se agenda
  CONFIRMED --> COMPLETED: se atendió
  CONFIRMED --> CANCELLED: con motivo
  CONFIRMED --> NO_SHOW: no llegó
  COMPLETED --> CANCELLED: corrección, con motivo
  CANCELLED --> PENDING: se retoma
  PENDING --> CONFIRMED
  PENDING --> CANCELLED: con motivo
```

Cualquier otro cambio se rechaza (`VALID_TRANSITIONS` en `bookings.service.ts`). Dos citas de la misma profesional no pueden cruzarse, salvo que una esté cancelada o marcada como no asistió.

## 4. De la cita a la encuesta

```mermaid
sequenceDiagram
  actor E as Equipo
  participant A as App
  participant W as WhatsApp
  actor C as Clienta

  E->>A: Marca la cita como completada
  E->>A: Pide el enlace de la encuesta
  A-->>E: Enlace único de esa cita
  E->>W: Envía el mensaje desde su teléfono
  W->>C: Recibe el enlace
  C->>A: Responde sin crear cuenta
  opt Si marca la casilla de promociones
    A->>A: Guarda su permiso, con la fecha
  end
  Note over A,C: Una respuesta por cita, hasta 30 días después.<br/>Solo se muestran el servicio y la fecha.
  A-->>E: La respuesta queda privada, para el estudio
```

La app no envía mensajes sola: siempre los envía una persona.

## 5. Datos principales

Solo las tablas que se usan a diario y sus relaciones. El detalle está en `packages/db/prisma/schema.prisma`.

```mermaid
erDiagram
  User ||--o| Staff : "si es del equipo"
  User ||--o{ Booking : "clienta de"
  Staff ||--o{ Booking : atiende
  ServiceCategory ||--o{ Service : agrupa
  Service ||--o{ Booking : "se agenda en"
  Staff }o--o{ Service : ofrece
  Staff ||--o{ AvailabilitySlot : "horario de"
  User ||--o{ ClientNote : "notas sobre"
  Booking ||--o| Review : encuesta
  FinancialReport ||--o{ DailyIncome : "ingresos de la quincena"
  FinancialReport ||--o{ ReportExpense : "gastos de la quincena"
  BalanceSheet ||--o{ BalanceItem : "lo que tiene y debe al cierre del mes"
  FinancialReport ||--o| ReportConfig : "reparto, pagos al equipo hechos y retiro de los socios"
  Staff ||--o{ DailyIncome : genera
  User ||--o{ AuditEvent : "queda registrado"
```

- **Clientas y equipo** están en la misma tabla (`User`); el rol las distingue. Las clientas no inician sesión.
- **Las finanzas no cambian solas con las citas**: se traen con «Cargar desde citas» y se guardan por quincena.
- **Balance general:** se escribe a mano al cierre de cada mes (lo que tiene y lo que debe el estudio); el patrimonio es la resta. Un mes sin guardar parte del último cierre.
- **Bolsillos:** desde un saldo inicial, la app suma lo que cada quincena reparte (ahorro, reinversión, insumos menos sus deducciones, la parte de los socios menos lo que retiraron) y los movimientos registrados. Los pagos al equipo de una quincena no marcados como hechos quedan como deuda. «Socios» es lo que queda del neto después de los demás bolsillos (en la base, `ownerSalary*`); Natalia cobra además su comisión como profesional, que va en «Pagos al equipo». Esas líneas se calculan al abrir el balance y no se guardan.
- **Clienta borrada:** se eliminan sus datos y queda `anonymizedAt`; sus citas siguen contando en ingresos y estadísticas.

## 6. Quién puede hacer qué

| | Administradora | Profesional |
|---|---|---|
| Agenda, citas, clientas y encuestas | Sí | Sí, con límites por revisar (#42 y #43) |
| Borrar clientas, exportar datos | Sí | No |
| Servicios y precios | Sí | Solo consulta |
| Equipo y horarios | Sí | Solo consulta horarios |
| Finanzas | Sí | Solo sus propios ingresos |
| Registro de actividad | Sí | No |
