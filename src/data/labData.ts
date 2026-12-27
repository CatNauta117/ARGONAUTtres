export type LabCategoryId = 'cooling' | 'co2' | 'shielding' | 'material' | 'power';

export interface LabCard {
  id: string;
  name: string;
  mass: number;
  note: string;
  con: string;
  /** power draw per minute (cooling / co2) */
  pw?: number;
  /** effectiveness 0..1+ (cooling / co2 / shielding / material) */
  eff?: number;
  /** CO₂ cartridge saturation point in minutes */
  capacityMinutes?: number;
  /** energy-draw multiplier (material) */
  energyMult?: number;
  /** battery capacity in "energy units" (power) */
  capacity?: number;
}

export interface LabScenario {
  id: 'dust' | 'cold' | 'flare' | 'long';
  name: string;
  dur: number;
  budget: number;
  tags: string[];
  env: { th: number; dustMul: number; radMul: number; workload: number };
  focus: LabCategoryId[];
  desc: string;
  why: string;
}

export const labScenarios: LabScenario[] = [
  {
    id: 'dust',
    name: 'Dust-Storm Traverse',
    dur: 90,
    budget: 135,
    tags: ['Dust', 'Thermal'],
    env: { th: 1.25, dustMul: 2.2, radMul: 0.5, workload: 1.1 },
    focus: ['cooling', 'shielding'],
    desc: 'A 90-minute traverse to the sampling site while a dust storm rolls in.',
    why: 'Dust storms coat seals and solar cells and make every system work harder for the same result.',
  },
  {
    id: 'cold',
    name: 'Polar Night Repair',
    dur: 70,
    budget: 125,
    tags: ['Cold', 'Power'],
    env: { th: 0.25, dustMul: 0.3, radMul: 0.4, workload: 0.7 },
    focus: ['cooling', 'power'],
    desc: 'A stationary repair job on the night side, where temperatures plunge.',
    why: 'Without sunlight the suit must hold onto body heat while still running on stored battery power.',
  },
  {
    id: 'flare',
    name: 'Solar Particle Event',
    dur: 60,
    budget: 130,
    tags: ['Radiation'],
    env: { th: 1.0, dustMul: 0.4, radMul: 2.4, workload: 0.9 },
    focus: ['shielding'],
    desc: 'An EVA caught in an unexpected burst of solar radiation.',
    why: 'Solar particle events can push radiation dose far above the normal daily background level.',
  },
  {
    id: 'long',
    name: 'Extended Sampling Run',
    dur: 150,
    budget: 150,
    tags: ['Endurance', 'CO₂'],
    env: { th: 1.1, dustMul: 1.0, radMul: 0.8, workload: 1.4 },
    focus: ['co2', 'power'],
    desc: 'A long, physically demanding EVA collecting many samples.',
    why: 'Long, active EVAs generate CO₂ and body heat for hours — removal and cooling must keep pace the whole time.',
  },
];

export const labCategories: { id: LabCategoryId; label: string }[] = [
  { id: 'cooling', label: 'Cooling System' },
  { id: 'co2', label: 'CO₂ Removal' },
  { id: 'shielding', label: 'Radiation Shielding' },
  { id: 'material', label: 'Suit Material' },
  { id: 'power', label: 'Power System' },
];

export const labCards: Record<LabCategoryId, LabCard[]> = {
  cooling: [
    { id: 'radiator', name: 'Passive Radiator Panels', mass: 5, pw: 0.05, eff: 0.3, note: 'Simple fins that radiate heat away with no moving parts.', con: 'Barely keeps up once the astronaut starts working hard.' },
    { id: 'lcg', name: 'Liquid Cooling Garment', mass: 12, pw: 0.22, eff: 0.75, note: 'Tubes of chilled water worn against the skin carry heat away by conduction.', con: 'Needs a steady trickle of power the whole EVA.' },
    { id: 'sublimator', name: 'Sublimator Loop', mass: 18, pw: 0.12, eff: 1.15, note: 'Rejects heat by letting ice sublimate straight into vacuum.', con: 'The heaviest cooling option, and it can also over-cool a suit in a cold environment.' },
  ],
  co2: [
    { id: 'lioh', name: 'Basic LiOH Cartridge', mass: 6, pw: 0.04, eff: 0.35, capacityMinutes: 100, note: 'A simple chemical cartridge that absorbs CO₂ by reacting with it.', con: 'Fixed capacity — it saturates on long or physically demanding EVAs.' },
    { id: 'scrubber', name: 'Standard Scrubber', mass: 10, pw: 0.18, eff: 0.65, note: 'An actively circulated CO₂ scrubber bed.', con: 'A moderate, steady power draw for the whole mission.' },
    { id: 'rca', name: 'Regenerable RCA Scrubber', mass: 16, pw: 0.32, eff: 0.95, note: 'Rapid Cycle Amines that can be regenerated and reused instead of thrown away.', con: 'The heaviest and most power-hungry CO₂ option.' },
  ],
  shielding: [
    { id: 'std-layer', name: 'Standard Outer Layer', mass: 8, eff: 0.25, note: "The suit's normal micrometeoroid and dust layer.", con: 'Only minimal shielding against charged particles.' },
    { id: 'multi-layer', name: 'Multi-Layer Shielding', mass: 16, eff: 0.6, note: 'Extra polymer layers that block more incoming radiation.', con: 'Noticeably heavier than the standard layer.' },
    { id: 'bnnt', name: 'BNNT Heavy Shielding', mass: 26, eff: 0.9, note: 'Boron-nitride nanotubes, effective even against neutrons and cosmic rays.', con: 'The single heaviest component you can add to the suit.' },
  ],
  material: [
    { id: 'lightweight', name: 'Lightweight Fabric', mass: -10, energyMult: 0.85, eff: 0.35, note: 'A thin, flexible weave that is easiest to move and work in.', con: 'Wears out fast and gives little structural protection against dust and abrasion.' },
    { id: 'standard-comp', name: 'Standard Composite', mass: 0, energyMult: 1, eff: 0.65, note: "The suit's baseline balance of mass, durability and mobility.", con: 'No particular advantage over a specialized choice.' },
    { id: 'reinforced', name: 'Reinforced Composite', mass: 14, energyMult: 1.15, eff: 0.9, note: 'A thicker layup for durability and structural protection.', con: 'Stiffer and heavier, which raises effort and power use all mission long.' },
  ],
  power: [
    { id: 'compact-batt', name: 'Compact Battery', mass: 6, capacity: 55, note: 'Light to carry, but limited capacity.', con: 'May not last through a long or power-hungry EVA.' },
    { id: 'std-batt', name: 'Standard Battery', mass: 12, capacity: 95, note: 'The default balance of mass and runtime.', con: 'No particular advantage over a specialized choice.' },
    { id: 'hi-batt', name: 'High-Capacity Battery', mass: 22, capacity: 150, note: 'Maximum runtime for the most demanding missions.', con: 'Adds significant mass that the astronaut has to carry all mission.' },
  ],
};

export type LabLoadout = Record<LabCategoryId, string>;

export const defaultLoadout = (): LabLoadout => ({
  cooling: 'radiator',
  co2: 'lioh',
  shielding: 'std-layer',
  material: 'standard-comp',
  power: 'std-batt',
});

export interface LabResult {
  mass: number;
  overMass: number;
  energyPerMin: number;
  power: number;
  finalThermal: number;
  thermalQuality: number;
  finalCO2: number;
  co2Quality: number;
  finalRadiation: number;
  radiationQuality: number;
  finalWear: number;
  integrityQuality: number;
  powerQuality: number;
  qualities: Record<LabCategoryId, number>;
  total: number;
  weakest: LabCategoryId;
  ready: boolean;
  co2Saturated: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function labCompute(scenario: LabScenario, loadout: LabLoadout): LabResult {
  const cooling = labCards.cooling.find((c) => c.id === loadout.cooling)!;
  const co2 = labCards.co2.find((c) => c.id === loadout.co2)!;
  const shield = labCards.shielding.find((c) => c.id === loadout.shielding)!;
  const material = labCards.material.find((c) => c.id === loadout.material)!;
  const battery = labCards.power.find((c) => c.id === loadout.power)!;

  const cardMass = cooling.mass + co2.mass + shield.mass + material.mass + battery.mass;
  const mass = 40 + cardMass;
  const overMass = Math.max(0, mass - scenario.budget);
  const workload = scenario.env.workload * (1 + overMass * 0.012);

  const energyPerMin = (0.09 + (cooling.pw ?? 0) + (co2.pw ?? 0)) * (material.energyMult ?? 1) * (1 + overMass * 0.01);
  const capacity = battery.capacity ?? 95;
  const power = clamp(Math.round((100 * (capacity - energyPerMin * scenario.dur)) / capacity), 0, 100);

  const finalThermal = clamp(50 + (scenario.env.th - (cooling.eff ?? 0)) * 30 * (workload / scenario.env.workload), 0, 100);
  const thermalQuality = clamp(Math.round(100 - Math.abs(finalThermal - 50) * 2), 0, 100);

  let finalCO2 = Math.min(100, Math.round(workload * 70 * (1 - (co2.eff ?? 0) * 0.85)));
  const co2Saturated = (co2.capacityMinutes ?? Infinity) < scenario.dur;
  if (co2Saturated) finalCO2 = Math.max(finalCO2, 68);
  const co2Quality = 100 - finalCO2;

  const finalRadiation = Math.min(100, Math.round(scenario.env.radMul * 55 * (1 - (shield.eff ?? 0) * 0.82)));
  const radiationQuality = 100 - finalRadiation;

  const finalWear = Math.min(100, Math.round(scenario.env.dustMul * 50 * (1 - (((material.eff ?? 0) + (shield.eff ?? 0)) / 2) * 0.8)));
  const integrityQuality = 100 - finalWear;

  const qualities: Record<LabCategoryId, number> = {
    cooling: thermalQuality,
    co2: co2Quality,
    shielding: radiationQuality,
    material: integrityQuality,
    power,
  };

  const weights: Record<LabCategoryId, number> = {
    cooling: 0.2,
    co2: 0.2,
    shielding: 0.2,
    material: 0.2,
    power: 0.2,
  };
  for (const f of scenario.focus) weights[f] += 0.15;

  const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
  const total = Math.round(
    (Object.keys(qualities) as LabCategoryId[]).reduce((sum, k) => sum + qualities[k] * weights[k], 0) / totalWeight,
  );

  const weakest = (Object.keys(qualities) as LabCategoryId[]).reduce((a, b) => (qualities[b] < qualities[a] ? b : a));

  return {
    mass,
    overMass,
    energyPerMin,
    power,
    finalThermal,
    thermalQuality,
    finalCO2,
    co2Quality,
    finalRadiation,
    radiationQuality,
    finalWear,
    integrityQuality,
    powerQuality: power,
    qualities,
    total,
    weakest,
    ready: total >= 70 && Object.values(qualities).every((q) => q >= 45),
    co2Saturated,
  };
}
