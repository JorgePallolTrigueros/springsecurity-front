# Nébula

Panel de misiones y tripulaciones ficticias hecho con HTML, CSS y JavaScript. Sustituye las antiguas pantallas de ejemplo de usuarios, proyectos, direcciones y funciones. Funciona sin dependencias de interfaz.

## Probar la demo

Abre [index.html](index.html) en un navegador moderno. El archivo [datos.js](datos.js) contiene únicamente ejemplos públicos. La demo conserva los cambios en memoria durante la visita. Recargar o pulsar **Reiniciar** recupera los datos de partida. Para la versión del portfolio se bloquean las conexiones y los envíos de formularios con una política de seguridad de contenido.

- Usa las flechas de **Misiones** para viajar entre Marte, Saturno y Neptuno. Puedes abrir una ficha, cambiar las fechas y actualizar el avance de una misión.
- En **Tripulación** busca por nombre o función, filtra por base o misión y edita el retrato y las asignaciones de cada persona. Hay ocho retratos originales en SVG.
- En **Bases y funciones** puedes crear y editar opciones. Retira sus asignaciones antes de eliminar una base, una función o una misión. Los cambios de función de la tripulación no conceden permisos en el servidor.

## Conectar con Spring Boot

Coloca [Springsecurityclases](https://github.com/JorgePallolTrigueros/Springsecurityclases) y este repositorio en carpetas vecinas con esos nombres exactos. Para probar las dos revisiones juntas usa la rama `fix/equipo-seguro` en ambos repositorios mientras estén pendientes de integración.

Con JDK 21, ejecuta desde la carpeta de la API en PowerShell lo siguiente.

```powershell
.\mvnw.cmd clean verify -Ppanel
java -jar target/nebula-1.0.0.jar
```

En Linux y macOS sustituye `.\mvnw.cmd` por `sh ./mvnw`. Abre [el servidor local](http://127.0.0.1:8085/). El perfil de Maven `panel` empaqueta HTML, CSS, JS y arte en el mismo servidor. Excluye la muestra de este repositorio y suministra los datos desde la API. El navegador comparte origen con Spring y recibe un token CSRF de `GET /api/sesion` para las operaciones de escritura.

En la demo H2, **Gestionar → Entrar como gestor** permite editar los datos de ejemplo. Cualquier persona que alcance esa demo puede hacerlo. Mantén el servidor en el equipo local y utiliza datos ficticios. El perfil MySQL requiere credenciales y una base preparada según el README de la API. En ese perfil, todo el equipo requiere autenticación y el formulario de edición del gestor puede mostrar datos de contacto privados.

## Comprobar la muestra

Con Node.js 22 o superior, ejecuta `node --test nebula.test.cjs` y `node --check nebula.js`. Las pruebas revisan datos, referencias, archivos, independencia de la API y ausencia de campos personales en la muestra. Para revisar el flujo completo, reasigna un tripulante, abre la misión de destino y recarga. En la copia estática se restablece la muestra y con el servidor se conserva el cambio mientras la base siga activa.

Los planetas son ilustraciones generadas por procedimientos matemáticos. Las órbitas son decorativas. Las animaciones respetan la opción de movimiento reducido del sistema.
