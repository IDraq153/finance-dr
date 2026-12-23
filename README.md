# Mis gastos

App web (PWA) para registrar gastos en soles desde el iPhone.

## Estado
- [x] Parte 1: registro rápido, categorías editables, guardado en el teléfono, instalable.
- [x] Parte 2: Google Sheets (Apps Script), envío pendiente sin internet y exportar a Excel.
- [x] Parte 3: resúmenes, gráficos y tope mensual.
- [x] Parte 4: Atajo de iOS y publicación en GitHub Pages.

## Conectar con Google Sheets

No tienes que crear la hoja a mano: el script crea la carpeta "Finanzas" en tu Drive (o usa la que ya tengas), dentro el archivo "Gastos 2027" y la hoja de cada mes cuando llega el primer gasto.

1. En la computadora, entra a https://script.google.com y pulsa **Nuevo proyecto**.
2. Borra lo que aparece y pega todo el contenido de `apps-script/Codigo.gs`.
3. En la línea `const CLAVE = 'cambia-esta-clave'` escribe una clave larga que solo tú sepas. Guarda (Ctrl+S).
4. Arriba, en la lista de funciones, elige **probar** y pulsa **Ejecutar**. Google pedirá permisos: elige tu cuenta, **Configuración avanzada**, **Ir a (tu proyecto)** y **Permitir**. El aviso sale porque el script es tuyo y Google no lo ha revisado.
5. Revisa tu Google Drive: en la carpeta **Finanzas** debe estar el archivo del año con un gasto de prueba de S/ 1. Borra esa fila cuando quieras.
6. Pulsa **Implementar > Nueva implementación**, tipo **Aplicación web**. En **Ejecutar como** pon **Yo** y en **Quién tiene acceso**, **Cualquier usuario**. Pulsa **Implementar** y copia la dirección que termina en `/exec`.
7. En la app, toca el engranaje, pega la dirección y la clave, y toca **Probar y guardar**.

"Cualquier usuario" permite que el teléfono envíe sin iniciar sesión; el script rechaza todo lo que no traiga tu clave. No compartas la dirección ni la clave.

Si cambias el script, entra a **Implementar > Administrar implementaciones**, edita y elige **Versión nueva**. Así la dirección no cambia.

## Atajo de iOS (anotar sin abrir la app)

1. Abre la app **Atajos**, toca **+** y ponle de nombre **Anotar gasto**.
2. Agrega **Solicitar entrada**: tipo **Número**, pregunta "¿Cuánto gastaste?".
3. Agrega **Lista** y escribe tus categorías: Comida, Pasajes, Salidas, Cosas para la PC, Universidad, Gym, Otros.
4. Agrega **Seleccionar de la lista** (usa la lista anterior).
5. Agrega **Obtener contenido de URL** y pega tu dirección `/exec`. En "Mostrar más": **Método: POST**, **Cuerpo de la solicitud: JSON**, con tres campos de texto:
   - `clave`: tu clave
   - `monto`: la variable **Entrada proporcionada**
   - `categoria`: la variable **Ítem seleccionado**
6. Agrega **Mostrar resultado** con **Contenido de URL**. Si todo va bien verás "Guardado: S/ …".
7. Widget: deja presionada la pantalla de inicio, toca **Editar > Agregar widget > Atajos** y elige **Anotar gasto**.

El Atajo necesita internet. Lo que envíes aparece en la app la próxima vez que la abras.

## Cómo se sincroniza

- Sin internet, los gastos quedan en el teléfono y se envían al volver la conexión con la app abierta.
- Al abrir la app se traen los gastos de la hoja que no estén en el teléfono (por ejemplo los del Atajo).
- Borrar en la app borra en la hoja. Borrar o editar una fila a mano en la hoja **no** cambia lo que ya está en el teléfono.

## Publicar en GitHub Pages

1. En GitHub, en el repositorio: **Settings > Pages > Build and deployment > Source: GitHub Actions**.
2. Cada `git push` a `main` corre las pruebas, compila y publica (pestaña **Actions**).
3. La app queda en `https://<tu-usuario>.github.io/<repositorio>/`. Ábrela en Safari del iPhone y toca **Compartir > Agregar a inicio**.

## Desarrollo
```
npm install
npm run dev      # abre la app en tu computadora
npm test         # pruebas
npm run build    # genera dist/ para publicar
```
