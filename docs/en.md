# Lifedomus

Control your Lifedomus (Delta Dore) home automation box from Gladys, locally: lights, dimmers, shutters, sensors and detectors.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Lifedomus** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Gladys and the box must be on the same local network. Nothing goes through the internet.

1. Enter the **address** of the box (IP address or name) and save.
2. Click **List sites and users**: the message shows the key of each site (`SITE_…`) and of each user (`USER_…`).
3. Copy the **site key**, the **user key** and the user's **password**, then save.
4. Click **Test the connection**: it shows the box version and the number of devices found.

Optional fields:

- **Certificate fingerprint**: the box uses a self-signed certificate. Leave this empty to trust the certificate seen on the first connection (it is then checked on every request until the integration restarts), or paste its SHA-256 fingerprint to pin it for good.
- **Refresh interval**: how often the box is read (60 seconds by default, 30 at least).

## Usage

In **Integrations → Lifedomus → Discovery**, the devices of the box show up. Add the ones you want.

| Box family                       | In Gladys                                                                          |
| -------------------------------- | ---------------------------------------------------------------------------------- |
| Lights, sockets                  | On/off. Dimmers add a brightness. RGB strips are on/off only.                      |
| Motors (shutters, blinds, gates) | Open / close / stop, and position (100 % = open).                                  |
| Sensors                          | Temperature, humidity, brightness, CO₂, pressure. Other sensor models are ignored. |
| Detectors                        | Motion, presence, opening, leak, smoke, carbon monoxide.                           |

States are read every refresh interval. A command from Gladys is sent at once. Changes made with the box's own remotes show up at the next refresh.

## Scenes and dashboards

**Triggers**

- **Detector triggered**: a detector goes from calm to triggered. Filter by detector; the scene gets the detector name and its room. A detection shorter than the refresh interval can be missed.
- **Box connection changed**: the box becomes unreachable, or answers again.

**Actions**

- **Refresh the Lifedomus devices**: reads the box now (outputs: devices read, box reachable).
- **Switch a Lifedomus light**: turns a light on or off.
- **Move a Lifedomus shutter**: opens, closes or stops a shutter.

**Widget**: **Lifedomus box** shows the connection, the number of lights, shutters, sensors and detectors, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-lifedomus/issues). The box protocol was documented by the community integration [hassio-lifedomus](https://github.com/svalsemey/hassio-lifedomus).
