# POR3 — Identidad visual v1.0

## Concepto
Marca de una aplicación de pádel social. Mascota: pelota con actitud, tres rayos y sonrisa cómplice. La marca se escribe **POR3**. La propuesta fue aprobada el 16 de diciembre de 2026.

## Archivos
- `svg/`: maestros vectoriales editables, sin fuentes ni imágenes incrustadas. Las variantes "oscuro" están pensadas para superficies oscuras; las "claro", para superficies claras. El fondo de los logotipos y la mascota es transparente.
- `png/`: exportaciones de alta resolución con transparencia de los maestros.
- `pwa/`: ícono de aplicación principal (verde eléctrico), versión oscura, variant maskable y favicon en PNG e ICO; Apple Touch Icon de 180 × 180.
- `colores.css`: variables CSS de la identidad.
- `manifest-icons.json`: fragmento de la lista de íconos para un manifest, no sustituye el manifest completo.
- `vista-previa.png`: presentación de los maestros vectoriales.
- `referencia-aprobada.png`: lámina conceptual aprobada, usada como referencia para reconstruir los trazados (no se usa como archivo de producción).

## Paleta
- Azul noche: #071B35 — fondo principal, texto oscuro y contorno.
- Verde eléctrico: #B9FF24 — acción principal, acentos y mascota.
- Blanco: #F7FAFF — contraste, logotipo en fondos oscuros.

Para textos pequeños sobre verde use azul noche. Para textos pequeños sobre azul noche use blanco; reserve el verde para destacar acciones. Para fondos claros use los SVG variantes "claro", con el 3 verde contorneado en azul noche.

## Integración sugerida para Claude
Repositorio: `jorgepoveda81/por3`. Sin asumir un framework ni modificar el repositorio, se sugiere colocar los directorios de recursos en la carpeta de archivos estáticos públicos correspondiente, por ejemplo `public/brand/` si el framework la usa. 
- Encabezado oscuro: `svg/por3-logo-horizontal-oscuro.svg`.
- Encabezado claro: `svg/por3-logo-horizontal-claro.svg`.
- Pantalla de bienvenida: `svg/por3-logo-vertical-oscuro.svg`.
- Favicon: `pwa/favicon.ico` y/o `svg/por3-favicon.svg`.
- PWA: usar la lista `manifest-icons.json` ajustando rutas a la estructura real. Mantener `theme_color` y `background_color` en #071B35 y usar la variante verde como ícono principal.
- Apple: `<link rel="apple-touch-icon" href="/brand/pwa/apple-touch-icon.png">`.
- Añadir `alt="POR3"` a los logos; evitar estirar, recortar o rotar el arte.

## Nota de producción
Los trazados SVG recrean manualmente las formas de la referencia aprobada; los contornos y espaciados se han regularizado para permitir escalado, por lo que no son una copia píxel a píxel. Los PNG se exportaron desde los maestros SVG. Validar el aspecto dentro de la interfaz real antes de publicar.
