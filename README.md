# Lifedomus

Control your Lifedomus (Delta Dore) home automation box locally from Gladys: lights, shutters, sensors and detectors.

_Intégration Lifedomus pour Gladys Assistant._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: first version. Local access only (the box on your network); the protocol comes from the community integration [hassio-lifedomus](https://github.com/svalsemey/hassio-lifedomus).

## Install

From Gladys: **Integrations** → external integrations store → **Lifedomus** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/gboulvin/gladys-lifedomus · Open in a codespace: https://codespaces.new/gboulvin/gladys-lifedomus

The Docker image is published by the **Release** workflow as `ghcr.io/gboulvin/gladys-lifedomus:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
