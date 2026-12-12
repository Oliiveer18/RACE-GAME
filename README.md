# Autopista al Límite

Juego de conducción en autopista (moto y coche) para navegador, con carrera online de dos jugadores.

- Un jugador pulsa **JUGAR ONLINE → CREAR PARTIDA** y le da el código de 5 números a su amigo.
- El amigo pulsa **JUGAR ONLINE**, escribe el código y **UNIRME**.
- La conexión es directa entre los dos (WebRTC con PeerJS): no hace falta la misma wifi.
- Controles: mando PS5, teclado o táctil.

## Comprobación de estabilidad

`tests/estabilidad.cjs` prueba desde el botón **JUGAR** con dimensiones táctiles
de iPhone en Chromium. Retrasa la respuesta de versión hasta que la partida
está en marcha y fuerza una pérdida WebGL en coche. No requiere Supabase
ni una sala online. Chromium no sustituye una prueba en Safari de iPhone.

```sh
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
node tests/estabilidad.cjs
```

Si hay versión disponible, se aplica manualmente desde el menú. Al publicar una
versión, actualizar juntos `BUILD_ID` en `index.html` y `b` en `version.json`.

En iPhone/iPad se usa un perfil WebGL de menor consumo: resolución fija por
tamaño de pantalla, reflejos precalculados ligeros y sin precarga simultánea de
shaders. El nitro y la física no cambian. Para probarlo en otros dispositivos
añade `?modo=estable`; para aislar el sonido en un diagnóstico, añade `audio=0`.
