# App de Android

La app (`apps/android`, Kotlin) es nativa por fuera y por dentro muestra la misma tienda (`/ar`) y el mismo panel (`/admin`) que la web. No hay dos sistemas: las cuentas, el carrito, los pedidos y el stock son los mismos, y un cambio publicado en Vercel aparece en la app sin subir una versión nueva.

| Lo hace la app | Lo hace la web |
| --- | --- |
| Barra de abajo (tienda, administrador o guardián), número del carrito, pantalla de inicio y sin conexión | Catálogo, experiencia 3D, carrito, compra, cuenta y panel |
| Mercado Pago y Google en el navegador del teléfono, y la vuelta a la app | Crear el pedido, cobrar y confirmar |
| Cámara, galería, impresión del QR, teléfono, mapas y mail | Guardar las fotos, generar el QR |
| Abrir los links de la tienda y accesos directos del ícono (panel, armar regalo) | |

Hay que subir una versión nueva a Google Play solo si cambia algo de `apps/android`: la barra, el ícono, los permisos o la dirección de la tienda (`baseUrl` en `gradle.properties`).

## Cómo se comunican

- La app agrega `RegalarIA-Android/<versión>` al navegador y el objeto `RegalarIAApp`. La web le avisa el carrito, el rol del equipo y qué imprimir (`apps/storefront/src/lib/app.ts`). Solo la tienda puede usarlo.
- El pago se abre en el navegador. Al terminar, `/api/payment-return` vuelve a la app; si Android no la abre sola, aparece el botón "Volver a la app" (`src/server/http/open-app.ts`). Si el cliente cierra la ventana, la app le pregunta a la tienda si el pago entró.
- `apps/storefront/public/.well-known/assetlinks.json` le prueba a Android que la app y la web son del mismo dueño.

## Compilar

Hace falta el SDK de Android (viene con Android Studio) y Java 17 o 21. Se puede abrir `apps/android` con Android Studio o, desde esa carpeta:

```powershell
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21"; .\gradlew.bat testDebugUnitTest lintRelease bundleRelease assembleRelease
```

- Para Google Play: `app/build/outputs/bundle/release/app-release.aab`
- Para instalar a mano: `app/build/outputs/apk/release/app-release.apk`
- Contra la tienda local: `adb reverse tcp:8000 tcp:8000` y `.\gradlew.bat installDebug -PbaseUrl=http://localhost:8000`
- Si los tests fallan con "class VS", hay una comilla suelta en la variable PATH de Windows (en la entrada de `jdk1.7.0_71`): borrala.

Antes de cada subida se aumentan `versionCode` y `versionName` en `app/build.gradle.kts`.

## Firma

La clave de subida está en `E:\YO\PROGRAMACION\regalos2-firma-android`, fuera del repositorio, con sus contraseñas en `keystore.properties` (hay una copia en `apps/android`, ignorada por Git). Guardá esa carpeta en un lugar seguro y no la mandes por chat. Si se pierde, se pide otra clave de subida en Play Console.

## Publicar en Google Play

1. Cargar `CONTACT_EMAIL` en Vercel (sale en la política de privacidad y en contacto) y publicar la web.
2. Crear la app en Play Console: español (Latinoamérica), aplicación, gratis. El identificador `com.regalaria.app` no se puede cambiar después de la primera subida.
3. Subir el `.aab` a **Prueba interna** y aceptar Play App Signing.
4. Copiar el SHA-256 de la **clave de firma de la app** (Integridad de la app) y sumarlo a `assetlinks.json`, sin borrar el que está. Sin esto, los links no abren la app solos en las versiones bajadas de Play.
5. Completar la ficha y las declaraciones de abajo.
6. Pasar a prueba cerrada y después a producción. Las cuentas **personales** creadas después del 13/11/2023 necesitan 12 testers anotados durante 14 días seguidos antes de pedir producción ([ayuda de Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=es-419)); la prueba interna no cuenta. Las cuentas de organización no tienen ese requisito.

### Ficha

- **Nombre:** RegalarIA
- **Descripción corta:** Encontrá el regalo ideal, armá la caja con tu dedicatoria y mandalo.
- **Descripción completa:** RegalarIA te ayuda a regalar bien y sin vueltas. Contanos para quién es y te sugerimos qué regalar. Armá la caja en 3D, escribí la dedicatoria con ayuda de inteligencia artificial, elegí el día y la franja de entrega y pagá con Mercado Pago. Guardá a tus personas y sus fechas importantes para que no se te pase ninguna.
- **Categoría:** Compras
- **Ícono y gráfico destacado:** `apps/android/play/`
- **Capturas:** al menos 2 de teléfono, con el catálogo real ya cargado.

### Declaraciones

| Tema | Respuesta |
| --- | --- |
| Política de privacidad | `https://regalaria.vercel.app/ar/privacidad` |
| Eliminar la cuenta | `https://regalaria.vercel.app/ar/eliminar-cuenta` (en la app: Mi cuenta, Perfil) |
| Anuncios | No |
| Acceso a la app | Dar un usuario cliente de prueba. El panel es solo del equipo: explicarlo y dar un usuario **Guardián** de prueba si lo piden |
| Datos que se recopilan | Nombre, email, teléfono, dirección, compras, textos y fotos que sube el equipo. Cifrados en tránsito, se pueden borrar, sin publicidad |
| Ubicación, contactos, micrófono | No se usan |
| Clasificación de contenido | Vende bebidas alcohólicas: declararlo. Público de 18 años o más |
| Contenido generado con IA | Sí: sugerencias y dedicatorias en texto |
| Pagos | Productos físicos, por Mercado Pago (no corresponde la facturación de Google Play) |

Google revisa con más cuidado las apps que muestran una web. A favor están la barra, la cámara, la impresión, los links y los accesos directos nativos, y que la web es propia. La aprobación la decide Google.

## Pendiente

- Notificaciones en el teléfono (pedido en camino, fechas importantes): necesitan un proyecto de Firebase.
- iPhone: la web ya está preparada; falta la app equivalente y una cuenta de desarrollador de Apple.
