# MeshCentral

Lleva sus ordenadores de **MeshCentral** a Gladys: cuáles están en línea, quién ha iniciado sesión, su
sistema operativo, cuándo se vieron por última vez, y órdenes para despertarlos, reiniciarlos y
apagarlos en sus escenas.

Sin relación con MeshCentral ni con sus autores. Probada con un servidor **MeshCentral 1.3.3** real y
un MeshAgent Linux real; las sesiones de Windows y el Wake-on-LAN en una red real no: sus comentarios
son bienvenidos.

## Vista general

- **Ordenadores**: un dispositivo de Gladys por ordenador de sus grupos de dispositivos: en línea (su
  MeshAgent está conectado), sesión de usuario abierta, usuarios conectados, sistema operativo,
  visto por última vez, tiempo de actividad.
- **Resumen de MeshCentral**: un dispositivo con los ordenadores en línea y fuera de línea.
- **Disparadores de escena**: un ordenador pasa a fuera de línea, un ordenador vuelve a estar en línea
  (con la duración de su ausencia).
- **Órdenes** (desactivadas por defecto): despertar un ordenador (Wake-on-LAN a través de
  MeshCentral), reiniciarlo, apagarlo.
- **Widget del panel**: ordenadores en línea y fuera de línea, sesiones abiertas y la lista de los
  ordenadores fuera de línea.

La integración mantiene una conexión abierta con MeshCentral: un ordenador que se conecta o se
desconecta aparece en Gladys en pocos segundos.

## Requisitos

- Un servidor **MeshCentral** accesible desde Gladys (autoalojado, con Docker o sin él).
- Una **cuenta** de MeshCentral que vea los grupos de dispositivos que se van a supervisar. Lo mejor
  es una cuenta dedicada, con solo los permisos necesarios («Reiniciar / Apagar» y «Despertar Dispositivos» para las órdenes).
- Una cuenta con **autenticación de dos factores** no puede iniciar sesión solo con su contraseña:
  cree en su lugar un **token de inicio de sesión** (Mi cuenta → Tokens de inicio de sesión) y use el
  nombre de usuario (`~t:...`) y la contraseña que le da MeshCentral.

## Configuración

| Campo                                  | Qué introducir                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| Dirección de MeshCentral               | La dirección con la que abre MeshCentral, p. ej. `https://mesh.example.com`.      |
| Nombre de usuario                      | La cuenta de MeshCentral, o el nombre de usuario de un token de inicio de sesión. |
| Contraseña                             | Su contraseña.                                                                    |
| Grupos supervisados                    | Nombres de los grupos, separados por comas. Vacío: todos los que ve la cuenta.    |
| Aceptar un certificado autofirmado     | MeshCentral crea uno al instalarse: actívelo solo para su propio servidor.        |
| Intervalo de actualización             | De 1 a 10 minutos. Conexiones y desconexiones llegan al instante de todos modos.  |
| Permitir las acciones de energía       | Desactivado por defecto. Encendido, reinicio y apagado.                           |
| Idioma de los nombres de las funciones | Se fija al añadir un dispositivo a Gladys; también se usa para los mensajes.      |

Con varios dominios, añada la ruta del dominio a la dirección (`https://mesh.example.com/cliente1/`).
Después use **Probar la conexión**: indica el número de ordenadores supervisados, en cuántos grupos y
cuántos están en línea — o el motivo del fallo.

## Dispositivos

Abra la pestaña **Descubrimiento** de la integración y añada los ordenadores que desea supervisar.

| Función                    | Unidad | Notas                                                           |
| -------------------------- | ------ | --------------------------------------------------------------- |
| En línea                   | sí/no  | El MeshAgent del ordenador está conectado a MeshCentral.        |
| Sesión de usuario abierta  | sí/no  | Al menos un usuario ha iniciado sesión, según el MeshAgent.     |
| Usuarios conectados        | texto  | Sus nombres (`DOMINIO\usuario` en Windows), o «Nadie».          |
| Sistema operativo          | texto  | Tal como lo muestra MeshCentral.                                |
| Visto por última vez       | texto  | «Ahora» en línea; si no, la fecha y la hora de su desconexión.  |
| Tiempo de actividad        | horas  | Desde el último arranque del ordenador, mientras está en línea. |
| Ordenadores en línea       | número | Dispositivo de resumen, solo grupos supervisados.               |
| Ordenadores fuera de línea | número | Dispositivo de resumen, solo grupos supervisados.               |

Solo se leen los grupos «gestionados mediante un agente de software»: los grupos solo Intel AMT,
los dispositivos sin agente y los puertos IP-KVM no tienen MeshAgent que indique si están en línea.

## Widget

El widget **Ordenadores MeshCentral** muestra los ordenadores en línea y fuera de línea, las sesiones
abiertas y la lista de los ordenadores fuera de línea, con el nombre que les dio en Gladys. Dos
ajustes ocultan las sesiones y la lista.

## Disparadores de escena

- **Ordenador MeshCentral fuera de línea**: su MeshAgent se desconecta (ordenador apagado, en reposo o
  sin red). Cualquier ordenador de los grupos supervisados, añadido a Gladys o no. Variables: nombre
  del ordenador, grupo de dispositivos, sistema operativo.
- **Ordenador MeshCentral de nuevo en línea**: las mismas variables, más los minutos fuera de línea.

Ambos pueden limitarse a un ordenador. Solo se activan ante un cambio: un reinicio de Gladys, de la
integración o de MeshCentral nunca los activa (cuando MeshCentral vuelve, la integración espera 3 minutos a que los agentes se reconecten).

## Órdenes

**Despertar un ordenador**, **Reiniciar un ordenador** y **Apagar un ordenador**, como botones de la
página de la integración y como acciones de escena. Desactivadas por defecto: active «Permitir las
acciones de energía».

- La cuenta de MeshCentral necesita el permiso **«Despertar Dispositivos»** en el grupo para despertar, y el permiso **«Reiniciar / Apagar»** para reiniciar o apagar. La integración los
  comprueba primero: MeshCentral aceptaría la orden sin hacer nada.
- Reiniciar y apagar requieren un ordenador en línea; las sesiones abiertas se cierran sin
  preguntar y se pierde el trabajo no guardado.
- El Wake-on-LAN lo envían los MeshAgents en línea de sus grupos y el servidor: requiere un ordenador
  que MeshCentral ya haya visto (conoce su tarjeta de red), el Wake-on-LAN activado en su firmware y
  otro agente en la misma red.

## Ejemplos de escenas

- Cuando un ordenador MeshCentral pase a fuera de línea, enviar un mensaje: «{{triggerEvent.data.device_name}} ({{triggerEvent.data.group}}) está fuera de línea».
- Cada día laborable a las 7:30, despertar el ordenador de la oficina.
- A las 23:00, cuando «Sesión de usuario abierta» del ordenador de los niños sea «no», apagarlo.

## Solución de problemas

| Mensaje                                     | Qué hacer                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------ |
| Nombre de usuario o contraseña rechazados   | Compruébelos; la integración solo lo vuelve a intentar al guardar o al probar. |
| Autenticación de dos factores               | Cree un token de inicio de sesión en MeshCentral y use su nombre y contraseña. |
| Bloqueada tras demasiados intentos fallidos | MeshCentral bloquea 10 minutos por defecto: espere y vuelva a probar.          |
| Certificado rechazado                       | Active «Aceptar un certificado autofirmado», o use un certificado real.        |
| No responde como MeshCentral                | Compruebe la dirección, y la ruta del dominio si su servidor tiene varios.     |
| Ningún grupo supervisado                    | Compruebe «Grupos supervisados» y que la cuenta ve esos grupos.                |

## Limitaciones

- Probada con un MeshCentral 1.3.3 real y un MeshAgent Linux real (en un contenedor); las sesiones
  de Windows, el Wake-on-LAN y el efecto del reinicio y del apagado en un ordenador real no: sus
  comentarios son bienvenidos en el foro.
- Los usuarios conectados son los que informa el MeshAgent; un ordenador fuera de línea muestra
  «Nadie».
- Una contraseña incorrecta no se vuelve a intentar sola, para que MeshCentral no bloquee la
  dirección de Gladys.
- Los ordenadores de los grupos sin agente no se muestran, ni un ordenador compartido con la cuenta sin su grupo.
- Un servidor que pagina la lista de dispositivos (`maxDeviceView`) solo da la primera página.
