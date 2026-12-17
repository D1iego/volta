# Volta

[Abrir la tienda](https://volta-two-gamma.vercel.app/) · [Pruebas automáticas](https://github.com/D1iego/volta/actions/workflows/checks.yml)

Tienda de demostración para Perú desarrollada con Next.js App Router, TypeScript, React y Zustand.

![Catálogo de Volta en escritorio](docs/volta.jpg)

## Recorrido de la demo

1. Entra a **Ver producto**, elige una variante y agrega dos unidades al carrito.
2. Prueba la búsqueda y los filtros. Guarda un favorito y recarga para comprobar la persistencia.
3. Selecciona **Continuar compra**, usa un nombre ficticio y elige el punto de recojo. Pulsa **Simular compra** y abre **Mis pedidos** desde el icono de la caja.

Puedes completar el recorrido sin crear una cuenta ni introducir una tarjeta.

## Idiomas y tema

Elige ES o EN junto al buscador. El tema sigue al sistema hasta que eliges el sol o la luna. Las preferencias se guardan en el navegador. Prueba buscar `iPhone salvia` o `iPhone sage` en cualquiera de los idiomas. Los importes siguen en soles.

![Volta en inglés con tema oscuro](docs/dark-en.jpg)

## Desarrollo local

Con Node 24, ejecuta `npm ci` y `npm run dev`. Para verificar producción usa `npm run build` y `npm start`.

El catálogo de ejemplo está en `app/catalog.ts`. La búsqueda combina modelo, categoría y variante. Los precios son ilustrativos. El carrito admite hasta diez unidades por variante y se guarda junto a los favoritos en localStorage. El checkout simula un recojo en tienda y descarta el nombre del formulario sin procesar pagos.

Las fotos de producto proceden de Apple Store y apple.com. Apple y sus marcas pertenecen a sus titulares. Este proyecto educativo es independiente y no está afiliado a Apple.

## Prueba de compra

Instala Playwright para Python con `python3 -m pip install playwright` y `python3 -m playwright install chromium`. Arranca la tienda con `npm start -- -p 3100` después de compilar. En otra terminal usa `npm test`. Para cambiar la dirección define SHOP_URL. La prueba utiliza un contexto de navegador aislado y verifica tamaños de pantalla, carrito, favoritos, recarga, compra, búsqueda y filtros.

## Fichas y pedidos

Next.js genera las ocho rutas de producto al compilar. Por ejemplo, visita `/producto/iphone-17-salvia-256` y elige otra variante. Cada página tiene su título y descripción. Las recomendaciones priorizan la misma categoría y excluyen el modelo seleccionado.

El botón de la caja abre Mis pedidos. Como invitado, guarda las últimas 20 compras simuladas en localStorage con fecha, punto de recojo, productos, cantidades y precios al comprar. El nombre se descarta. Los pedidos de invitado permanecen en este navegador.

## Cuentas de Volta

La aplicación Next.js lee NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY de .env.local. Usa .env.example como plantilla. En una instalación sin esas variables funciona como tienda de invitados. No uses claves secretas. La migración de supabase/migrations ya está aplicada a Volta. Solo debes ejecutarla si usas otra base vacía.

Para probar en tu computadora abre http://localhost:3000 tras ejecutar `npm ci` y `npm run dev`. En Authentication → URL Configuration de Supabase, verifica que el origen de la tienda esté autorizado y que Site URL corresponda al entorno de destino. Al publicar, agrega el dominio HTTPS definitivo y cambia Site URL antes de probar los correos. Si el destino no está permitido, Supabase puede redirigir a Site URL.

Desde Mi cuenta puedes registrarte, confirmar el correo, iniciar sesión, editar tu nombre y salir. El nombre del perfil se guarda en Supabase Auth. Al comprar con sesión, se registran en demo_orders los productos, fecha, precios y punto de recojo. Cada cuenta puede consultar sus propios pedidos. Mis pedidos muestra los 20 más recientes. El carrito y los favoritos siguen siendo locales. El HTML independiente funciona solo en modo invitado.

Si cambias el catálogo, actualiza los precios y variantes de la función snapshot_demo_items mediante una nueva migración. Las pruebas SQL de tests/isolation.sql usan dos usuarios dentro de una transacción que se revierte. La prueba de navegador `SHOP_URL=http://localhost:3000 python3 tests/account.py` simula las respuestas de Auth y REST sin enviar correos.

## Stripe Checkout de prueba

La demo permite simular compras sin credenciales. La aplicación Next.js muestra además **Probar pago con Stripe** al configurar estas dos variables en el servidor y reiniciarlo.

- `STRIPE_SECRET_KEY` debe contener una clave de prueba de Stripe que empiece por `sk_test_`. Usa .env.local en desarrollo o las variables privadas del proyecto en Vercel. No la subas al repositorio ni uses el prefijo NEXT_PUBLIC.
- `VOLTA_URL` debe coincidir con el origen del navegador, sin rutas. Ejemplos válidos son `http://localhost:3000` para desarrollo y el dominio HTTPS definitivo para Vercel.

En Stripe usa una cuenta de pruebas con pagos por tarjeta en PEN habilitados. La página alojada por Stripe acepta la tarjeta de prueba 4242 4242 4242 4242, una fecha futura y tres cifras de CVC. Usa datos ficticios.

El servidor calcula los precios del catálogo en céntimos y crea una sesión con una clave de idempotencia por intento. Al regresar en la misma pestaña y con la misma cuenta, consulta a Stripe y compara sesión, estado, moneda, total, pedido, artículos y punto de recojo antes de guardar la compra de prueba. Cancelar conserva el carrito. El HTML independiente no incluye el servidor de pagos.

Esta integración está limitada a demostraciones. La tienda admite pedidos simulados directamente y su historial no acredita pagos reales. Si el comprador cierra la pestaña antes de regresar, el pedido no se registra automáticamente. Para vender harían falta, entre otros cambios, un webhook con firma verificada y un registro de pagos gestionado exclusivamente por el servidor.

Ejecuta `npm run test:stripe` para las pruebas del servidor. Con Next.js en ejecución, usa `SHOP_URL=http://localhost:3000 python3 tests/payment.py` para las pruebas de navegador. Ambas utilizan respuestas simuladas, sin contactar a Stripe.
