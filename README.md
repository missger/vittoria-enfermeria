# Vittoria · Enfermería a domicilio (propuesta de diseño)

Demo estática para GitHub Pages: enfermería a domicilio en Providencia, Las Condes y La Reina.

- Mapa Leaflet + OpenStreetMap con enfermeras ordenadas por cercanía al domicilio.
- Servicios: inyectables, cuidado del adulto mayor y cuidado del recién nacido.
- Reserva en 4 pasos: hora → datos → lectura obligatoria de Anexos 1 y 2 → datos de transferencia listos para copiar con código de reserva.
- "Soy enfermera": inicio de sesión con Google **simulado**; cada enfermera activa/pausa su agenda y marca bloques.
- "Coordinación": verificación de transferencias contra cartola antes de confirmar.

Todo corre en el navegador (localStorage). Enfermeras, fotos (Unsplash) y datos bancarios son de ejemplo.
El sitio lleva `noindex` y `robots.txt` bloqueado mientras sea demo; al pasar a producción se quitan para posicionar en Google.
