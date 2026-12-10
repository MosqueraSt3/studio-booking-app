# Manual de Marca — Natalia Vásquez Studio

Fuente de verdad para todo ajuste visual del producto (web y futuros clientes). Cualquier cambio de diseño (colores, tipografía, uso del logo) debe basarse en este documento, no en valores inventados ad-hoc. Extraído de `manual de marca natalia vasquez.pdf` (14 feb 2026).

## Colores de marca

| Token semántico      | Hex       | Uso                                                          |
| -------------------- | --------- | ------------------------------------------------------------ |
| `brand.cream`        | `#EDE2CC` | Fondo claro, texto sobre fondos oscuros/marrón               |
| `brand.brown` (base) | `#513F32` | Color primario de marca — fondos, acentos, botones primarios |
| `brand.black`        | `#000000` | Texto, variante de logo sobre fondo oscuro                   |
| `brand.white`        | `#FFFFFF` | Fondo base de la interfaz                                    |

No usar colores de Tailwind por defecto (`rose-600`, `gray-900`, etc.) en pantallas nuevas o al tocar una pantalla existente — migrar a los tokens `brand.*` definidos en `apps/web/tailwind.config.ts`.

## Tipografía

| Elemento                      | Fuente         | Clase Tailwind     | Notas                                                                |
| ----------------------------- | -------------- | ------------------ | -------------------------------------------------------------------- |
| Todo el texto (UI y títulos)  | **Urbanist**   | `font-sans` (base) | Google Font (OFL). Jerarquía con tamaño y peso, no con otra fuente.  |
| Firma / acento script         | **Sacramento** | `font-firma`       | Google Font (OFL). Solo una o dos palabras de acento, nunca párrafos. |

Son las mismas fuentes que la landing (`NVSLandingPage`). Declaradas en `apps/web/app/fonts.ts` con `next/font/google` (se descargan en el build y se sirven desde el propio dominio), aplicadas como CSS variables en `<html>` en `apps/web/app/layout.tsx` y registradas en `apps/web/tailwind.config.ts` (`fontFamily.sans` y `fontFamily.firma`).

**No usar Bubbleboddy ni Autography:** no tienen licencia comercial (el archivo de Bubbleboddy era una versión *Trial*). Se retiraron del repo el 2026-11-28.

## Logo

Todos los assets viven en `apps/web/public/brand/`. Convención de nombres: `logo-{variante}-{color}.png`. `{color}` siempre corresponde 1:1 a un token de `## Colores de marca` (cream/brown/black/white) — nunca un hex nuevo.

### Variantes (`{variante}`)

| Variante   | Contenido                                                          | Fondo                                                   |
| ---------- | ------------------------------------------------------------------ | ------------------------------------------------------- |
| `hero`     | Monograma "NV" + wordmark + "Studio"                               | Degradado marrón sólido (imagen única, no recolorable)  |
| `badge`    | Monograma "NV" + wordmark + "Studio" dentro de un círculo          | Círculo de color sólido, transparente fuera del círculo |
| `full`     | Monograma "NV" + wordmark + "Studio"                               | Transparente                                            |
| `wordmark` | Solo el texto "NATALIA · VASQUEZ" + "Studio" (sin el monograma NV) | Transparente                                            |
| `monogram` | Solo el monograma "NV"                                             | Transparente                                            |

### Archivos

| Archivo                   | Variante · color       | Cuándo usar                                        |
| ------------------------- | ---------------------- | -------------------------------------------------- |
| `logo-hero.png`           | hero (fondo degradado) | Headers/heroes sobre fondo oscuro                  |
| `logo-badge-black.png`    | badge · black          | Favicon, avatar, fondos claros                     |
| `logo-badge-cream.png`    | badge · cream          | Fondos oscuros o de marca                          |
| `logo-badge-brown.png`    | badge · brown          | Uso general, versión principal del ícono           |
| `logo-full-black.png`     | full · black           | Lockup completo sobre fondo claro                  |
| `logo-full-white.png`     | full · white           | Lockup completo sobre fondo oscuro/marca           |
| `logo-full-cream.png`     | full · cream           | Lockup completo sobre fondo marrón/oscuro          |
| `logo-full-brown.png`     | full · brown           | Lockup completo sobre fondo claro/crema            |
| `logo-wordmark-black.png` | wordmark · black       | Solo texto, sobre fondo claro                      |
| `logo-wordmark-white.png` | wordmark · white       | Solo texto, sobre fondo oscuro/marca               |
| `logo-wordmark-cream.png` | wordmark · cream       | Solo texto, sobre fondo marrón/oscuro              |
| `logo-wordmark-brown.png` | wordmark · brown       | Solo texto, sobre fondo claro/crema                |
| `logo-monogram-black.png` | monogram · black       | Ícono suelto sobre fondo claro (favicon, app icon) |
| `logo-monogram-white.png` | monogram · white       | Ícono suelto sobre fondo oscuro/marca              |
| `logo-monogram-cream.png` | monogram · cream       | Ícono suelto sobre fondo marrón/oscuro             |
| `logo-monogram-brown.png` | monogram · brown       | Ícono suelto sobre fondo claro/crema               |

Reglas de uso (del manual):

- No deformar, rotar ni recolorear el logo fuera de las variantes de color de arriba (negro, blanco, crema, marrón).
- Mantener espacio de resguardo alrededor del logo — no pegarlo a bordes o a otros elementos.
- Elegir siempre el color que tenga contraste con el fondo (ej. sobre fondo blanco usar `black` o `brown`; sobre fondo marrón usar `cream` o `white`).

## Cómo se aplica esto en el código

- **Colores**: definidos como tokens en `apps/web/tailwind.config.ts` bajo `theme.extend.colors.brand`. Usar `bg-brand-brown`, `text-brand-cream`, etc. en vez de hex directos o clases de Tailwind por defecto.
- **Tipografía**: fuentes cargadas en `apps/web/app/fonts.ts` con `next/font/google`, aplicadas como CSS variables en `apps/web/app/layout.tsx`, y expuestas en Tailwind como `font-sans` (Urbanist, por defecto) / `font-firma` (Sacramento).
- **Logo**: importar desde `/public/brand/logo-*.png` con `next/image`.
- **Este archivo (`BRAND.md`)** es la referencia — está enlazado desde `AGENTS.md` / `CLAUDE.md` para que cualquier sesión de trabajo (humana o de Claude Code) lo tenga en cuenta automáticamente.

## Historial

- **2026-07-26**: Primera versión, extraída del manual de marca PDF entregado por el usuario. Paleta y logo definidos.
- **2026-07-26**: Fuentes de marca (Bubbleboddy ExtraLight, Autography) agregadas por el usuario e integradas vía `next/font/local` + tokens `font-brand`/`font-script` en Tailwind. Pendiente confirmar licencia de producción de Bubbleboddy (archivo entregado es una versión "Trial").
- **2026-11-28**: Bubbleboddy y Autography reemplazadas por Urbanist y Sacramento (Google Fonts, OFL) por licencia, igual que en la landing. `font-brand` se elimina (Urbanist es la base) y `font-script` pasa a `font-firma`.
