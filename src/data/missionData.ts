export interface ScoreBreakdown {
  science: number;
  lifeSupport: number;
  energyReserve: number;
  thermalControl: number;
  radiationDust: number;
  designEfficiency: number;
  total: number;
}

export interface MissionLocation {
  id: string;
  name: string;
  x: number;
  y: number;
  description: string;
  capacity: number;
  sampleType: string;
  thermalMod: number;
  dustMod: number;
  radiationMod: number;
}

export const missionLocations: MissionLocation[] = [
  {
    id: 'habitat',
    name: 'Habitat Base',
    x: 50,
    y: 80,
    description: 'The pressurized habitat — rest, resupply once, and end the mission here.',
    capacity: 0,
    sampleType: '',
    thermalMod: 1.0,
    dustMod: 0.5,
    radiationMod: 0.5,
  },
  {
    id: 'sampling',
    name: 'Mineral Sampling Site',
    x: 25,
    y: 35,
    description: 'Hot, sun-exposed rock with exposed mineral layers — up to 5 mineral samples.',
    capacity: 5,
    sampleType: 'mineral',
    thermalMod: 1.2,
    dustMod: 0.8,
    radiationMod: 1.1,
  },
  {
    id: 'geological',
    name: 'Geological Crater Rim',
    x: 75,
    y: 30,
    description: 'A crater rim with layered sediments — up to 4 core samples. Farther out, a bit more radiation.',
    capacity: 4,
    sampleType: 'core',
    thermalMod: 0.8,
    dustMod: 1.1,
    radiationMod: 1.3,
  },
];

export type MissionAction = 'move' | 'collect' | 'observe' | 'rest' | 'return' | 'resupply' | 'end';

export interface MissionActionResult {
  message: string;
  type: 'info' | 'warning' | 'success';
}

export type MissionOutcome = 'success' | 'safe_abort' | 'failure' | 'ongoing';

export interface ActiveEvent {
  id: 'dust' | 'cold' | 'flare';
  name: string;
  description: string;
  startMinute: number;
  endMinute: number;
}

export interface MissionState {
  o2: number;
  energy: number;
  co2: number;
  fatigue: number;
  thermal: number;
  radiation: number;
  dust: number;
  samples: number;
  mineral: number;
  core: number;
  observedSites: string[];
  siteSamples: Record<string, number>;
  time: number;
  currentLocation: string;
  visited: string[];
  resupplyUsed: boolean;
  events: ActiveEvent[];
  encounteredEvents: string[];
  outcome: MissionOutcome;
  failureReason: string;
  log: { action: string; detail: string; time: number }[];
}

export const CO2_DANGER_THRESHOLD = 70;

export const SUCCESS_SCORE_THRESHOLD = 70;
export const MIN_SAMPLES_FOR_SUCCESS = 4;

export function createInitialMissionState(): MissionState {
  // Each mission randomly picks 2 of the 3 hazards (shuffle & take first two)
  const pool: ActiveEvent['id'][] = ['dust', 'cold', 'flare'];
  const picked = pool.sort(() => Math.random() - 0.5).slice(0, 2);

  const events: ActiveEvent[] = picked.map((id) => {
    if (id === 'dust') {
      const start = 30 + Math.random() * 20;
      return {
        id,
        name: 'Dust Storm',
        description: 'Dust accumulation ×1.8, energy draw ×1.12 while it lasts.',
        startMinute: start,
        endMinute: start + 25,
      };
    }
    if (id === 'cold') {
      const start = 75 + Math.random() * 25;
      return {
        id,
        name: 'Cold Snap',
        description: 'Thermal balance shifts −0.8 — risk of over-cooling.',
        startMinute: start,
        endMinute: start + 25,
      };
    }
    const start = 75 + Math.random() * 25;
    return {
      id: 'flare',
      name: 'Solar Particle Event',
      description: 'Radiation gain ×2 while the flare lasts.',
      startMinute: start,
      endMinute: start + 25,
    };
  });

  return {
    o2: 100,
    energy: 100,
    co2: 0,
    fatigue: 0,
    thermal: 50,
    radiation: 0,
    dust: 0,
    samples: 0,
    mineral: 0,
    core: 0,
    observedSites: [],
    siteSamples: {},
    time: 0,
    currentLocation: 'habitat',
    visited: ['habitat'],
    resupplyUsed: false,
    events,
    encounteredEvents: [],
    outcome: 'ongoing',
    failureReason: '',
    log: [],
  };
}

export interface MissionConfig {
  pressure: number;
  cooling: number;
  co2Removal: number;
  powerAllocation: { cooling: number; co2: number; protection: number };
  material: 'standard' | 'reinforced' | 'lightweight';
  envProtection: number;
}

export interface SuitCapabilities {
  coolingEff: number;
  co2Eff: number;
  protEff: number;
  effectiveMass: number;
  suitStiffness: number;
  coolingEnergyPerMin: number;
  co2EnergyPerMin: number;
  protEnergyPerMin: number;
}

const MATERIAL_MOD = {
  lightweight: { protEff: 0.8, powerEff: 1.15, mass: 0.8 },
  standard: { protEff: 1.0, powerEff: 1.0, mass: 1.0 },
  reinforced: { protEff: 1.25, powerEff: 0.85, mass: 1.3 },
} as const;

export function caps(config: MissionConfig): SuitCapabilities {
  const materialMod = MATERIAL_MOD[config.material];
  const totalPower =
    config.powerAllocation.cooling + config.powerAllocation.co2 + config.powerAllocation.protection || 1;
  const pCool = config.powerAllocation.cooling / totalPower;
  const pCo2 = config.powerAllocation.co2 / totalPower;
  const pProt = config.powerAllocation.protection / totalPower;

  const coolingEff = (config.cooling / 100) * (0.3 + pCool * 0.7);
  const co2Eff = (config.co2Removal / 100) * (0.3 + pCo2 * 0.7);
  const protEff = (config.envProtection / 100) * (0.3 + pProt * 0.7) * materialMod.protEff;
  const effectiveMass = 40 + config.envProtection * 0.35 + (materialMod.mass - 1) * 20;
  const suitStiffness = 1 + (config.pressure - 60) * 0.006;

  const coolingEnergyPerMin = ((config.cooling / 100) * 0.4 + pCool * 0.3) / materialMod.powerEff;
  const co2EnergyPerMin = ((config.co2Removal / 100) * 0.35 + pCo2 * 0.25) / materialMod.powerEff;
  const protEnergyPerMin = ((config.envProtection / 100) * 0.12 + pProt * 0.1) / materialMod.powerEff;

  return {
    coolingEff,
    co2Eff,
    protEff,
    effectiveMass,
    suitStiffness,
    coolingEnergyPerMin,
    co2EnergyPerMin,
    protEnergyPerMin,
  };
}

export function getActiveEvent(state: MissionState): ActiveEvent | null {
  const t = state.time;
  return state.events.find((e) => t >= e.startMinute && t < e.endMinute) ?? null;
}

function locationThermalMod(state: MissionState): number {
  return missionLocations.find((l) => l.id === state.currentLocation)?.thermalMod ?? 1;
}

function locationDustMod(state: MissionState): number {
  return missionLocations.find((l) => l.id === state.currentLocation)?.dustMod ?? 1;
}

function locationRadiationMod(state: MissionState): number {
  return missionLocations.find((l) => l.id === state.currentLocation)?.radiationMod ?? 1;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function distanceBetween(aId: string, bId: string): number {
  const a = missionLocations.find((l) => l.id === aId)!;
  const b = missionLocations.find((l) => l.id === bId)!;
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function step(
  action: MissionAction,
  state: MissionState,
  config: MissionConfig,
  targetLocation?: string,
): MissionState {
  if (state.outcome !== 'ongoing') return state;

  const c = caps(config);
  const loc = missionLocations.find((l) => l.id === state.currentLocation)!;
  const event = getActiveEvent(state);
  const E = event
    ? {
        energyMul: event.id === 'dust' ? 1.12 : 1,
        radMul: event.id === 'flare' ? 2 : 1,
        dustMul: event.id === 'dust' ? 1.8 : 1,
        thermalShift: event.id === 'cold' ? -0.8 : 0,
      }
    : {};

  const me = (c.effectiveMass / 60) * c.suitStiffness;
  const ep = c.coolingEnergyPerMin + c.co2EnergyPerMin + c.protEnergyPerMin;

  let t = 0;
  let act = 1;
  let message = '';
  let type: MissionActionResult['type'] = 'info';
  let samplesGained = 0;
  const newObserved = [...state.observedSites];
  const newSiteSamples = { ...state.siteSamples };
  let mineral = state.mineral;
  let core = state.core;
  let fatigueDelta = 0;
  let resupply = false;

  switch (action) {
    case 'move':
    case 'return': {
      const targetId = action === 'return' ? 'habitat' : targetLocation!;
      const target = missionLocations.find((l) => l.id === targetId)!;
      t = Math.round(5 + distanceBetween(state.currentLocation, targetId) * 0.16);
      act = 1;
      message = `Traveled to ${target.name}. Time +${t} min.`;
      break;
    }
    case 'collect': {
      t = 9;
      act = 1;
      const count = newSiteSamples[state.currentLocation] ?? 0;
      if (count >= loc.capacity) {
        message = 'Site depleted — no more samples can be collected here.';
        type = 'warning';
        break;
      }
      if (state.fatigue > 90) {
        message = 'Hands too tired: the sample was ruined.';
        type = 'warning';
        break;
      }
      samplesGained = 1;
      newSiteSamples[state.currentLocation] = count + 1;
      if (state.currentLocation === 'sampling') mineral += 1;
      if (state.currentLocation === 'geological') core += 1;
      message = `Collected a ${loc.sampleType} sample (${state.samples + 1} total). Time +${t} min.`;
      type = 'success';
      break;
    }
    case 'observe': {
      t = 6;
      act = 0.6;
      if (newObserved.includes(state.currentLocation)) {
        message = 'This site has already been observed and documented.';
        type = 'info';
        break;
      }
      newObserved.push(state.currentLocation);
      message = `Site observed and documented. Science value increased. Time +${t} min.`;
      type = 'success';
      break;
    }
    case 'rest': {
      t = 10;
      act = 0.2;
      fatigueDelta = -28;
      message = `Rested. Fatigue −28. Time +${t} min.`;
      break;
    }
    case 'resupply': {
      t = 15;
      act = 0;
      resupply = true;
      message = 'Resupplied: oxygen +50, energy +60, CO₂ scrubbed, thermal normalized.';
      type = 'success';
      break;
    }
    case 'end': {
      return state; // handled by endMission()
    }
  }

  // Shared physiological/resource deltas
  const o2Cost = t * 0.32 * act * me;
  const energyCost =
    t * 0.42 * (0.1 * act + (action === 'resupply' ? 0 : ep)) * (1 + state.dust / 400) * (E.energyMul ?? 1);
  const co2Change =
    t * 0.6 * act * me * (1 - c.co2Eff * 0.85) - (action === 'rest' ? c.co2Eff * t * 0.8 : 0);

  let fatigueChange = fatigueDelta;
  if (action !== 'rest') fatigueChange += t * act * 0.26 * me;
  if (act > 0 && config.pressure < 45) fatigueChange += ((45 - config.pressure) / 45) * 12;
  if (act > 0 && c.co2Eff < 0.25) fatigueChange += (0.25 - c.co2Eff) * 10;

  const thermalChange =
    (locationThermalMod(state) + (E.thermalShift ?? 0) + 0.35 * act - 0.55 - c.coolingEff * 2.1) * t * 0.5;
  const radiationGain =
    locationRadiationMod(state) * (1 - c.protEff * 0.78) * (t / 3.3) * (E.radMul ?? 1);
  const dustGain =
    locationDustMod(state) * (1 - c.protEff * 0.6) * (t / 6) * (E.dustMul ?? 1) * (action === 'resupply' ? 0.3 : 1);

  const newState: MissionState = {
    ...state,
    o2: clamp(state.o2 - o2Cost, 0, 100),
    energy: clamp(state.energy - energyCost, 0, 100),
    co2: clamp(state.co2 + co2Change, 0, 100),
    fatigue: clamp(state.fatigue + fatigueChange, 0, 100),
    thermal: clamp(state.thermal + thermalChange, 0, 100),
    radiation: Math.max(0, state.radiation + radiationGain),
    dust: clamp(state.dust + dustGain, 0, 100),
    samples: state.samples + samplesGained,
    mineral,
    core,
    observedSites: newObserved,
    siteSamples: newSiteSamples,
    time: state.time + t,
    currentLocation:
      action === 'move'
        ? targetLocation!
        : action === 'return'
          ? 'habitat'
          : state.currentLocation,
    visited:
      action === 'move' && !state.visited.includes(targetLocation!)
        ? [...state.visited, targetLocation!]
        : state.visited,
    resupplyUsed: state.resupplyUsed || resupply,
    log: [...state.log, { action: action.toUpperCase(), detail: message, time: state.time + t }],
  };

  // Event warnings: log when an event begins (we are inside its window now)
  for (const e of newState.events) {
    if (
      newState.time >= e.startMinute &&
      newState.time < e.endMinute &&
      !newState.encounteredEvents.includes(e.id)
    ) {
      newState.encounteredEvents.push(e.id);
      newState.log.push({ action: 'EVENT', detail: `${e.name} began — ${e.description}`, time: newState.time });
    }
  }

  // Failure checks (first match wins)
  if (config.pressure < 20 && newState.currentLocation !== 'habitat') {
    newState.outcome = 'failure';
    newState.failureReason = 'Suit pressure was far too low: body fluids began to vaporize.';
  } else if (newState.o2 <= 0) {
    newState.outcome = 'failure';
    newState.failureReason = 'Oxygen depleted.';
  } else if (newState.energy <= 0) {
    newState.outcome = 'failure';
    newState.failureReason = 'Energy depleted. All systems offline.';
  } else if (newState.thermal >= 100) {
    newState.outcome = 'failure';
    newState.failureReason = 'Critical overheating.';
  } else if (newState.thermal <= 0) {
    newState.outcome = 'failure';
    newState.failureReason = 'Critical hypothermia.';
  } else if (newState.fatigue >= 100) {
    newState.outcome = 'failure';
    newState.failureReason = 'Exhaustion. The astronaut can no longer operate.';
  } else if (newState.radiation >= 100) {
    newState.outcome = 'failure';
    newState.failureReason = 'Radiation exposure exceeded safe limits.';
  } else if (newState.co2 >= 100) {
    newState.outcome = 'failure';
    newState.failureReason = 'CO₂ reached lethal levels.';
  }

  return newState;
}

export function calculateMissionScore(
  state: MissionState,
  config: MissionConfig,
  outcome: MissionOutcome,
): ScoreBreakdown {
  const mult = outcome === 'success' ? 1 : outcome === 'safe_abort' ? 0.8 : 0.35;

  const science = Math.min(100, state.samples * 15 + state.observedSites.length * 10);
  const lifeSupport = Math.min(100, state.o2 * 0.4 + (100 - state.co2) * 0.3 + (100 - state.fatigue) * 0.3);
  const energyReserve = state.energy;
  const thermalControl = Math.max(0, 100 - Math.abs(state.thermal - 50) * 2);
  const radiationDust = Math.max(0, (100 - state.radiation) * 0.6 + (100 - state.dust) * 0.4);

  const avgDemand = (config.cooling + config.co2Removal + config.envProtection) / 3;
  const totalPower =
    config.powerAllocation.cooling + config.powerAllocation.co2 + config.powerAllocation.protection || 1;
  const maxShare = Math.max(
    config.powerAllocation.cooling / totalPower,
    config.powerAllocation.co2 / totalPower,
    config.powerAllocation.protection / totalPower,
  );
  const powerImbalance = (maxShare - 1 / 3) * 100;
  const designEfficiency = Math.max(
    0,
    100 - Math.max(0, avgDemand - 65) * 1.8 - Math.max(0, powerImbalance - 20) * 1.2 - Math.max(0, config.pressure - 75) * 1.2,
  );

  const total = Math.round(
    Math.min(
      100,
      science * 0.3 +
        lifeSupport * 0.2 +
        energyReserve * 0.1 +
        thermalControl * 0.1 +
        radiationDust * 0.15 +
        designEfficiency * 0.15,
    ),
  );

  return {
    science: Math.round(science * mult),
    lifeSupport: Math.round(lifeSupport * mult),
    energyReserve: Math.round(energyReserve * mult),
    thermalControl: Math.round(thermalControl * mult),
    radiationDust: Math.round(radiationDust * mult),
    designEfficiency: Math.round(designEfficiency * mult),
    total,
  };
}

export function determineOutcome(state: MissionState, score: number): MissionOutcome {
  if (state.outcome === 'failure') return 'failure';
  if (state.samples >= MIN_SAMPLES_FOR_SUCCESS && score >= SUCCESS_SCORE_THRESHOLD) return 'success';
  return 'safe_abort';
}

export function endMission(state: MissionState, config: MissionConfig): {
  state: MissionState;
  score: ScoreBreakdown;
  outcome: MissionOutcome;
} {
  const score = calculateMissionScore(state, config, 'safe_abort'); // provisional scoring
  const outcome = determineOutcome(state, score.total);
  const finalScore = calculateMissionScore(state, config, outcome);
  return { state, score: finalScore, outcome };
}

export function generateDebrief(state: MissionState, outcome: MissionOutcome, config: MissionConfig): string {
  const c = caps(config);
  const parts: string[] = [];

  if (outcome === 'success') {
    parts.push(`Mission completed successfully. The astronaut returned to the habitat with ${state.samples} samples over ${state.time} minutes.`);
  } else if (outcome === 'safe_abort') {
    parts.push(`The mission ended in a safe abort with ${state.samples} samples over ${state.time} minutes. The astronaut is safe, but the objectives were not fully met.`);
  } else {
    parts.push(`Mission failed: ${state.failureReason}`);
  }

  if (state.encounteredEvents.length > 0) {
    const names = state.encounteredEvents.map((id) => {
      const e = state.events.find((ev) => ev.id === id);
      return e ? e.name : id;
    });
    parts.push(`Hazards encountered: ${names.join(', ')}.`);
  } else {
    parts.push('No hazards were encountered during this mission.');
  }

  if (config.pressure < 45) {
    parts.push(`The pressure setting (${config.pressure}%) was far below the safe range — decompression stress added significant fatigue.`);
  } else if (config.pressure > 80) {
    parts.push(`The pressure setting (${config.pressure}%) made the suit stiff (effort ×${c.suitStiffness.toFixed(2)}), increasing physical effort all mission long.`);
  }

  if (state.energy < 30) {
    parts.push(
      `Energy ended low at ${Math.round(state.energy)}%. The cooling (${config.cooling}%), CO₂ removal (${config.co2Removal}%), and protection (${config.envProtection}%) settings were drawing roughly ${(c.coolingEnergyPerMin + c.co2EnergyPerMin + c.protEnergyPerMin).toFixed(2)} energy per minute combined.`,
    );
  }

  if (state.co2 > 60) {
    parts.push(
      `CO₂ reached ${Math.round(state.co2)}% — the removal setting (${config.co2Removal}%) was insufficient for the workload. Resting or resupplying at the habitat scrubs CO₂ faster.`,
    );
  }

  if (state.thermal < 30 && config.cooling > 60) {
    parts.push(
      `Thermal ended at ${Math.round(state.thermal)}% with cooling at ${config.cooling}% — the suit over-cooled, especially during the cold snap.`,
    );
  } else if (state.thermal > 70) {
    parts.push(`Thermal ended at ${Math.round(state.thermal)}% — the cooling setting (${config.cooling}%) was not enough for the conditions.`);
  }

  if (state.radiation > 70) {
    const hadFlare = state.encounteredEvents.includes('flare');
    parts.push(
      `Radiation reached ${Math.round(state.radiation)}% — ${hadFlare ? 'a solar particle event doubled the dose and ' : ''}the protection setting (${config.envProtection}%) was insufficient.`,
    );
  }

  if (state.fatigue > 80) {
    parts.push(
      `Fatigue reached ${Math.round(state.fatigue)}%. The suit's effective mass (${Math.round(c.effectiveMass)} units) made every action more tiring.`,
    );
  }

  // Weakest category
  const score = calculateMissionScore(state, config, outcome);
  const categories: [string, number][] = [
    ['Science Return', score.science],
    ['Life Support', score.lifeSupport],
    ['Energy Reserve', score.energyReserve],
    ['Thermal Control', score.thermalControl],
    ['Radiation & Dust Exposure', score.radiationDust],
    ['Design Efficiency', score.designEfficiency],
  ];
  const weakest = categories.reduce((a, b) => (b[1] < a[1] ? b : a));
  parts.push(`The weakest area was ${weakest[0]} (${weakest[1]}%).`);

  parts.push('Educational simulation: these are simplified models, not validated engineering specifications.');
  return parts.join(' ');
}
