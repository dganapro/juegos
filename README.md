# GanaDev Games

Web de los juegos: https://dganapro.github.io/juegos/

- `index.html`: textos y secciones.
- `sala.js`: la sala 3D. La lista `CAST` tiene los datos y la historia de cada robot.
- `estilos.css`: tipografías, colores y versión para celular.
- `musica.js` y `audio/sector-7.mp3`: música de fondo (tema original; instrumentos de FluidR3 GM, licencia MIT). El botón «Música» la apaga.
- `web.js`: visitas, video, compartir y formulario de contacto. Sin el servidor, la página funciona igual.
- `video/`: clip del juego (computador y celular) y su portada.
- `herramientas/medicion_web.sql`: tablas y funciones de visitas y mensajes; pegar en el SQL Editor de Supabase. Abajo trae las consultas para verlos.
- `herramientas/retratos_enemigos.gd`: con qué se hicieron las fotos de los enemigos (se copia a `godot/tools` del juego).
- `modelos/`: geometría de los robots, exportada desde Godot.

El juego vive en https://github.com/dganapro/Juego-robots.

Para probarla en tu computador: `python -m http.server` en esta carpeta y abre http://localhost:8000.

Para saber de dónde llega la gente, agrega `?de=` al enlace: `https://dganapro.github.io/juegos/?de=instagram`.
