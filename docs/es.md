# Lifedomus

Controle en local su caja domótica Lifedomus (Delta Dore) desde Gladys: luces, reguladores, persianas, sensores y detectores.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Lifedomus** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Gladys y la caja deben estar en la misma red local. Nada pasa por Internet.

1. Introduzca la **dirección** de la caja (dirección IP o nombre) y guarde.
2. Haga clic en **Listar sitios y usuarios**: el mensaje muestra la clave de cada sitio (`SITE_…`) y de cada usuario (`USER_…`).
3. Copie la **clave del sitio**, la **clave del usuario** y la **contraseña** del usuario, y guarde.
4. Haga clic en **Probar la conexión**: muestra la versión de la caja y el número de dispositivos encontrados.

Campos opcionales:

- **Huella del certificado**: la caja usa un certificado autofirmado. Déjelo vacío para confiar en el certificado visto en la primera conexión (después se comprueba en cada petición hasta que la integración se reinicie), o pegue su huella SHA-256 para fijarlo definitivamente.
- **Intervalo de actualización**: frecuencia de lectura de la caja (60 segundos por defecto, 30 como mínimo).

## Uso

En **Integraciones → Lifedomus → Descubrimiento** aparecen los dispositivos de la caja. Añada los que desee.

| Familia de la caja                    | En Gladys                                                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------- |
| Luces, enchufes                       | Encendido/apagado. Los reguladores añaden un brillo. Las tiras RGB: solo encendido/apagado. |
| Motores (persianas, toldos, portones) | Abrir / cerrar / detener, y posición (100 % = abierto).                                     |
| Sensores                              | Temperatura, humedad, luminosidad, CO₂, presión. Los demás modelos se ignoran.              |
| Detectores                            | Movimiento, presencia, apertura, fuga, humo, monóxido de carbono.                           |

Los estados se leen en cada intervalo de actualización. Un comando desde Gladys se envía al instante. Los cambios hechos con los mandos de la caja aparecen en la siguiente actualización.

## Escenas y paneles

**Disparadores**

- **Detector activado**: un detector pasa de reposo a activado. Filtre por detector; la escena recibe el nombre del detector y su habitación. Una detección más corta que el intervalo de actualización puede perderse.
- **Conexión con la caja modificada**: la caja deja de ser accesible, o vuelve a responder.

**Acciones**

- **Actualizar los dispositivos Lifedomus**: lee la caja ahora (salidas: dispositivos leídos, caja accesible).
- **Encender o apagar una luz Lifedomus**: enciende o apaga una luz.
- **Mover una persiana Lifedomus**: abre, cierra o detiene una persiana.

**Widget**: **Caja Lifedomus** muestra la conexión, el número de luces, persianas, sensores y detectores, y un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-lifedomus/issues). El protocolo de la caja fue documentado por la integración comunitaria [hassio-lifedomus](https://github.com/svalsemey/hassio-lifedomus).
