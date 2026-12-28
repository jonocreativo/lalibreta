# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
[inferido del pedido] Una sola persona: Ale, dueño y único autor de La Libreta. Escribe sobre todo desde el celular, en momentos personales, a cualquier hora. El panel es su espacio privado para escribir, guardar borradores, programar y publicar.

## Product Purpose
La Libreta (lalibreta.cl) es su libreta pública de textos breves: prosa poética, reflexiones, oraciones, cartas. El panel (/admin) existe para que escribir sea fácil y dé ganas; éxito = que abra el panel y escriba, no que administre.

## Positioning
[inferido] No es un CMS ni un blog con métricas: es un cuaderno íntimo de una sola persona, donde lo que importa es la página en blanco y el texto.

## Operating Context
Celular primero (pantalla chica, teclado en pantalla, una mano), a veces computador. Sesión con correo y contraseña de Firebase. Los textos viven en Firestore, colección `posts` (titulo, contenido con saltos de línea y solo <strong>/<em>, timestamp, fecha en texto en mayúsculas, borrador, oculto). La web pública muestra los publicados de 7 en 7.

## Capabilities and Constraints
- Escribir con título y cuerpo; negrita y cursiva como únicos formatos.
- Guardado automático como borrador mientras escribe.
- Publicar ahora o programar para una fecha y hora; ocultar o mostrar; eliminar con confirmación.
- Sitio estático en Firebase Hosting (plan Spark), SDK compat 12.15.0 vía /__/firebase/; sin servidor propio.
- Solo su cuenta puede escribir (reglas de Firestore por UID).
- Pidió: poco texto, pocos colores, minimalista, íntimo, pensado para celular, que inspire a escribir.

## Brand Commitments
Nombre "La Libreta"; logo y firma manuscrita (logo.png, firma.png). La web pública usa la familia IM Fell; fechas en mayúsculas ("DOMINGO 8 NOVIEMBRE 2026, A LAS 3:40 PM"). Idioma: español de Chile.

## Evidence on Hand
52 textos reales en Firestore (respaldo local). No inventar métricas ni lectores.

## Product Principles
- La escritura primero: todo lo demás se esconde hasta que se necesita.
- Privado y tranquilo: nada que distraiga ni juzgue.
- Nunca perder un texto: guardar siempre, avisar con suavidad.
- Lo que se programa no se ve antes de su hora.
