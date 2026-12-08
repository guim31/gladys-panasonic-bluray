# Panasonic Blu-ray

Siga y controle sus **reproductores Blu-ray Panasonic** (DMP-BDT, DMP-BBT, DP-UB…) desde Gladys, en su red local,
mediante el mando de red que usan las aplicaciones de Panasonic: encendido, estado y posición de reproducción, teclas
del mando, escenas cuando un disco empieza o termina.

> Desarrollada sin el hardware, a partir de las implementaciones libres del protocolo (Home Assistant, openHAB): sus
> comentarios son bienvenidos en el foro de Gladys.

## Lo que obtiene

Un dispositivo por reproductor, con:

- **Encendido**: encendido / en espera. Encender desde la espera requiere el **Inicio rápido** (ver más abajo).
- **Estado**: lo que hace el reproductor (detenido, bandeja abierta, reproduciendo, en pausa, avance rápido,
  retroceso rápido, cámara lenta, en espera, apagado).
- **Reproductor de música de Gladys 5.3**: reproducción (reproducir, pausa, detener), duración y posición. El cuadro
  «Música» del panel muestra la barra de progreso. El protocolo no da título ni permite saltar a una posición.
- **Teclas del mando** como botones: reproducir, pausa, detener, anterior, siguiente, retroceso rápido, avance
  rápido, flechas, OK, volver, menú principal, menú contextual, mostrar estado, salir.

El reproductor se consulta cada 5 segundos (de 2 a 60, en la configuración); solo se envía a Gladys lo que cambia.

## Configuración

1. En el reproductor, en el menú **Ajustes** (Setup):
   - **Sistema → Inicio rápido (Quick Start): Sí**, para que el reproductor mantenga la red en espera y pueda
     encenderse desde Gladys;
   - modelos DMP-BDT / DMP-BBT: **Red → Ajustes de red → Ajustes de dispositivos remotos → Control remoto de
     dispositivos (Remote Device Operation): Sí** (registro automático);
   - modelos DP-UB: **Red → Control por voz (Voice Control): Sí**, si no el reproductor no responde en absoluto a la
     red.
2. Anote su dirección IP en **Red → Ajustes de red → Estado de la red** y resérvela en su router (DHCP). El
   reproductor solo responde a los equipos de **su propia subred**.
3. En Gladys, abra la **Configuración** de la integración e introduzca la dirección de hasta tres reproductores.
4. Solo modelos DP-UB: rechazan las teclas del mando sin una **clave del reproductor** (32 caracteres
   hexadecimales), que Panasonic no publica; el estado funciona sin ella. Si la tiene, introdúzcala en el campo de
   clave del reproductor.
5. Elija el intervalo de lectura y el **idioma de los nombres** (funciones, textos) y guarde. Pulse **Probar los
   reproductores**.
6. En **Descubrir**, añada los reproductores a Gladys.

## Acciones

- **Probar los reproductores**: pide su estado a cada reproductor configurado y lo muestra, o indica cuáles no
  responden.

## Escenas

Disparadores:

- **Reproducción iniciada**: el reproductor empieza a reproducir un disco o un archivo, desde parada, menú o
  espera. Una pausa o un avance rápido no terminan la reproducción. Filtro por reproductor. Variable: nombre del
  reproductor.
- **Reproducción terminada**: el reproductor sale de la reproducción (fin del disco, parada, bandeja abierta,
  espera). Mismo filtro y misma variable.

Acciones:

- **Pulsar una tecla**: envía una tecla del mando Panasonic (encender, poner en espera, abrir/cerrar la bandeja,
  inicio, teclas de color, audio, subtítulos, Netflix…). Encender y apagar usan las teclas dedicadas; un modelo que las rechaza recibe el conmutador de encendido, solo si el reproductor acaba de leerse en el estado opuesto.

## Panel

El widget **Panasonic Blu-ray** muestra el estado del reproductor, la posición y la duración, y hasta cuatro
botones: reproducción/pausa y parada durante una reproducción, expulsión y encendido. Los botones de expulsión y de
encendido pueden ocultarse en los ajustes del widget.

## Solución de problemas

- **Apagado (no responde)**: el reproductor está en espera sin Inicio rápido, desenchufado, o su dirección ha
  cambiado. Un reproductor DP-UB sin Control por voz nunca responde.
- **HTTP 404 en la prueba**: Gladys no está en la misma subred que el reproductor (otra VLAN, un router entre
  ambos).
- **«Rechazó el comando»**: la tecla no se aplica en esta pantalla, o el reproductor es un DP-UB sin clave del
  reproductor. Algunas teclas solo existen en algunos modelos (Netflix, subtítulos).
- **Sin duración**: los modelos DP-UB solo dan la posición; los modelos antiguos solo dan la duración de los discos
  Blu-ray.
- Más detalles en los registros: inicie la integración con `LOG_LEVEL=debug`.
