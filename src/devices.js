// -----------------------------------------------------------------------------
// Lifedomus devices <-> Gladys devices.
//
// The box lists its devices by category (Mobile/GetDevicesFromCatg). Each
// <device> carries a `device_key` (the platform id, stable: it feeds the Gladys
// external id), a CLSID that names its model, the properties it can be driven
// through (<actions>) and its current <states>.
//
// Supported: lights (on/off, dimmer, RGB strip as on/off), motors (shutters,
// blinds, gates), measurement sensors and detectors.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { find, findAll, text } from './xml.js';

export const KINDS = {
  LIGHT: 'light',
  DIMMER: 'dimmer',
  COVER: 'cover',
  SENSOR: 'sensor',
  DETECTOR: 'detector',
};

// Category CLSIDs asked to the box, and the kind of device each one holds.
export const CATEGORIES = [
  { clsid: 'CLSID-DEVC-A-EC', kind: KINDS.LIGHT },
  { clsid: 'CLSID-DEVC-A-MO', kind: KINDS.COVER },
  { clsid: 'CLSID-DEVC-M-CS', kind: KINDS.SENSOR },
  { clsid: 'CLSID-DEVC-S-DT', kind: KINDS.DETECTOR },
];

// Properties and actions of the box protocol.
const PROP = {
  TOR_SW: 'CLSID-DEVC-PROP-TOR-SW',
  DIMMER_SW: 'CLSID-DEVC-PROP-DIMMER-SW',
  DIMMER_POS: 'CLSID-DEVC-PROP-DIMMER-VA-POS',
  LEDRGB_SW: 'CLSID-DEVC-PROP-LEDRGB-SW',
  MOTOR_UD: 'CLSID-DEVC-PROP-MOTOR-UD',
  MOTOR_STOP: 'CLSID-DEVC-PROP-MOTOR-SW-STOP',
  MOTOR_POS: 'CLSID-DEVC-PROP-MOTOR-VA-POS',
};
const ACTION = {
  ON: 'CLSID-ACTION-ON',
  OFF: 'CLSID-ACTION-OFF',
  UP: 'CLSID-ACTION-UP',
  DOWN: 'CLSID-ACTION-DOWN',
  STOP: 'CLSID-ACTION-STOP',
  VALUE: 'CLSID-ACTION-VALUE',
};
const STATE = {
  ON_OFF: ['CLSID-STATE-LIGHT', 'CLSID-STATE-SOCKET', 'CLSID-STATE-LED'],
  POSITION: 'CLSID-STATE-POSITION-PERCENTAGE',
  TRIGGERED: 'CLSID-STATE-TRIGGERRED', // spelling of the box
  VALUE: 'CLSID-STATE-VALUE',
};

// Gladys cover state values.
export const COVER_STATE = { OPEN: 1, CLOSE: 0, STOP: -1 };

const FEATURE = {
  ON_OFF: 'on-off',
  BRIGHTNESS: 'brightness',
  COVER_STATE: 'cover-state',
  COVER_POSITION: 'cover-position',
  VALUE: 'value',
  TRIGGERED: 'triggered',
};

// Measurement sensors by model (CLSID-DEVC-M-CS<nn>).
const SENSOR_MODELS = {
  'CLSID-DEVC-M-CS15': {
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -50,
    max: 100,
  },
  'CLSID-DEVC-M-CS04': {
    category: DEVICE_FEATURE_CATEGORIES.HUMIDITY_SENSOR,
    unit: DEVICE_FEATURE_UNITS.PERCENT,
    min: 0,
    max: 100,
  },
  'CLSID-DEVC-M-CS06': {
    category: DEVICE_FEATURE_CATEGORIES.LIGHT_SENSOR,
    unit: DEVICE_FEATURE_UNITS.LUX,
    min: 0,
    max: 100000,
  },
  'CLSID-DEVC-M-CS09': {
    category: DEVICE_FEATURE_CATEGORIES.CO2_SENSOR,
    unit: DEVICE_FEATURE_UNITS.PPM,
    min: 0,
    max: 10000,
  },
  'CLSID-DEVC-M-CS14': {
    category: DEVICE_FEATURE_CATEGORIES.PRESSURE_SENSOR,
    unit: DEVICE_FEATURE_UNITS.HECTO_PASCAL,
    min: 800,
    max: 1200,
  },
};

// Detectors by model (CLSID-DEVC-S-DT<nn>).
const DETECTOR_CATEGORIES = {
  'CLSID-DEVC-S-DT09': DEVICE_FEATURE_CATEGORIES.MOTION_SENSOR,
  'CLSID-DEVC-S-DT11': DEVICE_FEATURE_CATEGORIES.PRESENCE_SENSOR,
  'CLSID-DEVC-S-DT02': DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
  'CLSID-DEVC-S-DT03': DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
  'CLSID-DEVC-S-DT10': DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
  'CLSID-DEVC-S-DT19': DEVICE_FEATURE_CATEGORIES.OPENING_SENSOR,
  'CLSID-DEVC-S-DT04': DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
  'CLSID-DEVC-S-DT05': DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
  'CLSID-DEVC-S-DT06': DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
  'CLSID-DEVC-S-DT07': DEVICE_FEATURE_CATEGORIES.LEAK_SENSOR,
  'CLSID-DEVC-S-DT08': DEVICE_FEATURE_CATEGORIES.SMOKE_SENSOR,
  'CLSID-DEVC-S-DT17': DEVICE_FEATURE_CATEGORIES.CO_SENSOR,
};

const parseBool = (value) =>
  ({ true: true, false: false })[
    String(value ?? '')
      .trim()
      .toLowerCase()
  ];

// The box writes decimals with a comma in some locales.
function parseNumber(value) {
  const number = Number(
    String(value ?? '')
      .trim()
      .replace(',', '.'),
  );
  return String(value ?? '').trim() === '' || !Number.isFinite(number) ? undefined : number;
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Turn a <device> node into a plain snapshot.
 * @param {import('./xml.js').XmlNode} node
 * @param {string} kind kind of the category it was listed in
 */
export function parseDevice(node, kind) {
  const key = text(node, 'device_key');
  const props = new Set(
    findAll(find(node, 'actions') ?? { children: [] }, 'action').map((a) => text(a, 'prop_clsid')),
  );
  const states = new Map();
  for (const state of findAll(find(node, 'states') ?? { children: [] }, 'state')) {
    const value = find(state, 'values/value');
    if (value) {
      states.set(text(state, 'state_clsid'), {
        value: text(value, 'value'),
        unit: text(value, 'unit'),
        type: text(state, 'type'),
      });
    }
  }
  const clsid = text(node, 'device_clsid');
  let finalKind = kind;
  if (kind === KINDS.LIGHT && props.has(PROP.DIMMER_POS)) {
    finalKind = KINDS.DIMMER;
  }
  return {
    key,
    clsid,
    kind: finalKind,
    label: text(node, 'label') || key,
    room: text(node, 'room_label'),
    props,
    states,
  };
}

/** Does the snapshot describe a device Gladys can use? */
export function isSupported(snapshot) {
  if (!/^DEVC_[0-9]{35}$/.test(snapshot.key)) {
    return false;
  }
  if (snapshot.kind === KINDS.SENSOR) {
    return snapshot.clsid in SENSOR_MODELS;
  }
  if (snapshot.kind === KINDS.DETECTOR) {
    return snapshot.clsid in DETECTOR_CATEGORIES;
  }
  return true;
}

/** Property that switches a light on and off. */
function switchProp(snapshot) {
  if (snapshot.props.has(PROP.LEDRGB_SW)) {
    return PROP.LEDRGB_SW;
  }
  return snapshot.kind === KINDS.DIMMER ? PROP.DIMMER_SW : PROP.TOR_SW;
}

/** Current values, `{ [featureName]: number }` (unknown ones are left out). */
export function readValues(snapshot) {
  const values = {};
  if (snapshot.kind === KINDS.LIGHT || snapshot.kind === KINDS.DIMMER) {
    const onOff = STATE.ON_OFF.map((clsid) => parseBool(snapshot.states.get(clsid)?.value)).find(
      (v) => v !== undefined,
    );
    const position = parseNumber(snapshot.states.get(STATE.POSITION)?.value);
    if (snapshot.kind === KINDS.DIMMER && position !== undefined) {
      values[FEATURE.BRIGHTNESS] = clamp(Math.round(position), 0, 100);
    }
    const on =
      onOff ??
      (snapshot.kind === KINDS.DIMMER && position !== undefined ? position > 0 : undefined);
    if (on !== undefined) {
      values[FEATURE.ON_OFF] = on ? 1 : 0;
    }
  } else if (snapshot.kind === KINDS.COVER) {
    const position = parseNumber(snapshot.states.get(STATE.POSITION)?.value);
    if (position !== undefined) {
      // The box counts 100 when closed: Gladys counts 100 when open.
      values[FEATURE.COVER_POSITION] = 100 - clamp(Math.round(position), 0, 100);
    }
  } else if (snapshot.kind === KINDS.SENSOR) {
    const value = parseNumber(snapshot.states.get(STATE.VALUE)?.value);
    if (value !== undefined) {
      values[FEATURE.VALUE] = value;
    }
  } else if (snapshot.kind === KINDS.DETECTOR) {
    const triggered = snapshot.states.get(STATE.TRIGGERED);
    let on = parseBool(triggered?.value);
    if (!triggered) {
      on = [...snapshot.states.values()]
        .filter((s) => s.type.toUpperCase() === 'BOOLEAN')
        .map((s) => parseBool(s.value))
        .find((v) => v !== undefined);
    }
    if (on !== undefined) {
      values[FEATURE.TRIGGERED] = on ? 1 : 0;
    }
  }
  return values;
}

const baseFeature = { has_feedback: false, keep_history: true };

/** Discovery payload of a device (every feature has name, min, max, read_only, has_feedback). */
export function buildDevice(gladys, snapshot) {
  const ids = gladys.externalIds(
    snapshot.kind === KINDS.DIMMER ? KINDS.LIGHT : snapshot.kind,
    snapshot.key,
  );
  const features = [];
  if (snapshot.kind === KINDS.LIGHT || snapshot.kind === KINDS.DIMMER) {
    features.push({
      ...baseFeature,
      name: 'On/Off',
      external_id: ids.feature(FEATURE.ON_OFF),
      category: DEVICE_FEATURE_CATEGORIES.LIGHT,
      type: DEVICE_FEATURE_TYPES.LIGHT.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
    });
    if (snapshot.kind === KINDS.DIMMER) {
      features.push({
        ...baseFeature,
        name: 'Brightness',
        external_id: ids.feature(FEATURE.BRIGHTNESS),
        category: DEVICE_FEATURE_CATEGORIES.LIGHT,
        type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
        has_feedback: true,
      });
    }
  } else if (snapshot.kind === KINDS.COVER) {
    features.push(
      {
        ...baseFeature,
        name: 'State',
        external_id: ids.feature(FEATURE.COVER_STATE),
        category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
        type: DEVICE_FEATURE_TYPES.SHUTTER.STATE,
        min: -1,
        max: 1,
        read_only: false,
        keep_history: false,
      },
      {
        ...baseFeature,
        name: 'Position',
        external_id: ids.feature(FEATURE.COVER_POSITION),
        category: DEVICE_FEATURE_CATEGORIES.SHUTTER,
        type: DEVICE_FEATURE_TYPES.SHUTTER.POSITION,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: false,
        has_feedback: true,
      },
    );
  } else if (snapshot.kind === KINDS.SENSOR) {
    const model = SENSOR_MODELS[snapshot.clsid];
    features.push({
      ...baseFeature,
      name: snapshot.label,
      external_id: ids.feature(FEATURE.VALUE),
      category: model.category,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: model.unit,
      min: model.min,
      max: model.max,
      read_only: true,
    });
  } else {
    features.push({
      ...baseFeature,
      name: snapshot.label,
      external_id: ids.feature(FEATURE.TRIGGERED),
      category: DETECTOR_CATEGORIES[snapshot.clsid],
      type: DEVICE_FEATURE_TYPES.SENSOR.BINARY,
      min: 0,
      max: 1,
      read_only: true,
    });
  }
  return { name: snapshot.label, external_id: ids.device, features };
}

/** The `externalIds` kind a snapshot is published under (dimmers are lights). */
export function externalKind(snapshot) {
  return snapshot.kind === KINDS.DIMMER ? KINDS.LIGHT : snapshot.kind;
}

/** Feature states to publish for a snapshot. */
export function buildStates(gladys, snapshot) {
  const ids = gladys.externalIds(externalKind(snapshot), snapshot.key);
  return Object.entries(readValues(snapshot)).map(([feature, state]) => ({
    device_feature_external_id: ids.feature(feature),
    state,
  }));
}

/**
 * Commands of a feature write, as an `executeAction` argument (undefined when
 * the feature is not writable).
 */
export function buildCommand(snapshot, featureName, value) {
  const base = { deviceKey: snapshot.key };
  if (featureName === FEATURE.ON_OFF) {
    return {
      ...base,
      propClsid: switchProp(snapshot),
      actionClsid: value === 1 ? ACTION.ON : ACTION.OFF,
    };
  }
  if (featureName === FEATURE.BRIGHTNESS) {
    return {
      ...base,
      propClsid: PROP.DIMMER_POS,
      actionClsid: ACTION.VALUE,
      args: { percentage: clamp(Math.round(value), 0, 100) },
    };
  }
  if (featureName === FEATURE.COVER_STATE) {
    return coverCommand(snapshot, value);
  }
  if (featureName === FEATURE.COVER_POSITION) {
    return {
      ...base,
      propClsid: PROP.MOTOR_POS,
      actionClsid: ACTION.VALUE,
      args: { position: 100 - clamp(Math.round(value), 0, 100) },
    };
  }
  return undefined;
}

/** Open, close or stop a cover (`COVER_STATE` values). */
export function coverCommand(snapshot, value) {
  const base = { deviceKey: snapshot.key };
  if (value === COVER_STATE.OPEN) {
    return { ...base, propClsid: PROP.MOTOR_UD, actionClsid: ACTION.UP };
  }
  if (value === COVER_STATE.CLOSE) {
    return { ...base, propClsid: PROP.MOTOR_UD, actionClsid: ACTION.DOWN };
  }
  return { ...base, propClsid: PROP.MOTOR_STOP, actionClsid: ACTION.STOP };
}

/** Name of the feature (last segment of its external id after the device id). */
export function featureNameOf(gladys, snapshot, featureExternalId) {
  const ids = gladys.externalIds(externalKind(snapshot), snapshot.key);
  return Object.values(FEATURE).find((name) => ids.feature(name) === featureExternalId);
}

/** Command of a light on/off, for the scene action. */
export function lightCommand(snapshot, on) {
  return buildCommand(snapshot, FEATURE.ON_OFF, on ? 1 : 0);
}
