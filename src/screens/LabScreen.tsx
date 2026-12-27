import { useState, useEffect } from 'react';
import {
  labScenarios,
  labCategories,
  labCards,
  defaultLoadout,
  labCompute,
  type LabCategoryId,
  type LabLoadout,
  type LabScenario,
} from '@/data/labData';
import {
  FlaskConical,
  Thermometer,
  Shield,
  Shirt,
  Battery,
  Play,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Award,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { sound } from '@/lib/sound';

type LabPhase = 'select' | 'build' | 'predict' | 'reveal';

const categoryIcon: Record<LabCategoryId, LucideIcon> = {
  cooling: Thermometer,
  co2: FlaskConical,
  shielding: Shield,
  material: Shirt,
  power: Battery,
};

export default function LabScreen() {
  const [phase, setPhase] = useState<LabPhase>('select');
  const [scenario, setScenario] = useState<LabScenario | null>(null);
  const [loadout, setLoadout] = useState<LabLoadout>(defaultLoadout());
  const [prediction, setPrediction] = useState<LabCategoryId | null>(null);
  const [completed, setCompleted] = useState<Set<string>>(new Set());

  const pickScenario = (s: LabScenario) => {
    setScenario(s);
    setLoadout(defaultLoadout());
    setPrediction(null);
    setPhase('build');
    sound.play('click');
  };

  const chooseCard = (cat: LabCategoryId, cardId: string) => {
    setLoadout((prev) => ({ ...prev, [cat]: cardId }));
    sound.play('click');
  };

  const submitPrediction = (cat: LabCategoryId) => {
    setPrediction(cat);
    setPhase('reveal');
    sound.play('transition');
  };

  const onRevealDone = (ready: boolean) => {
    if (ready && scenario) {
      setCompleted((prev) => new Set(prev).add(scenario.id));
    }
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4 sm:px-6 grid-overlay">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 fade-in">
          <div className="flex items-center gap-2 mb-1">
            <FlaskConical size={16} className="text-[#5b8def]" />
            <span className="text-[11px] font-mono-tech text-[#5a6a83] tracking-widest">SUIT LABORATORY</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">SUIT LAB</h1>
          <p className="text-sm text-[#7a8aa3] mt-1">
            Short engineering trials: build a loadout, predict its weakest link, and see what really happens.
          </p>
        </div>

        {phase === 'select' && (
          <ScenarioSelect key="select" completed={completed} onPick={pickScenario} />
        )}
        {phase === 'build' && scenario && (
          <BuildPhase
            key={`build-${scenario.id}`}
            scenario={scenario}
            loadout={loadout}
            onChoose={chooseCard}
            onBack={() => setPhase('select')}
            onRun={() => setPhase('predict')}
          />
        )}
        {phase === 'predict' && scenario && (
          <PredictPhase
            key={`predict-${scenario.id}`}
            scenario={scenario}
            onPredict={submitPrediction}
            onBack={() => setPhase('build')}
          />
        )}
        {phase === 'reveal' && scenario && (
          <RevealPhase
            key={`reveal-${scenario.id}`}
            scenario={scenario}
            loadout={loadout}
            prediction={prediction}
            onReady={onRevealDone}
            onAdjust={() => setPhase('build')}
            onNewScenario={() => setPhase('select')}
          />
        )}
      </div>
    </div>
  );
}

// --- Phase 1: scenario grid ---
function ScenarioSelect({ completed, onPick }: { completed: Set<string>; onPick: (s: LabScenario) => void }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 fade-in">
      {labScenarios.map((s) => {
        const done = completed.has(s.id);
        return (
          <button
            key={s.id}
            onClick={() => onPick(s)}
            className="panel clip-notch p-6 text-left transition-all duration-200 hover:scale-[1.01] hover:shadow-[0_0_25px_rgba(91,141,239,0.2)] group"
          >
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-display text-base font-bold text-white tracking-wide group-hover:text-[#7da5f5] transition-colors">{s.name}</h3>
              {done && (
                <span className="flex items-center gap-1 text-[10px] font-mono-tech text-[#e8c56a] shrink-0">
                  <CheckCircle2 size={12} /> EVA READY
                </span>
              )}
            </div>
            <p className="text-xs text-[#b0bcd0] leading-relaxed mb-3">{s.desc}</p>
            <div className="flex flex-wrap gap-1.5">
              {s.tags.map((t) => (
                <span key={t} className="px-2 py-0.5 rounded border border-[rgba(91,141,239,0.25)] bg-[rgba(91,141,239,0.08)] text-[9px] font-mono-tech text-[#7da5f5] tracking-wider">
                  {t.toUpperCase()}
                </span>
              ))}
              <span className="px-2 py-0.5 rounded border border-[rgba(64,96,150,0.2)] text-[9px] font-mono-tech text-[#5a6a83] tracking-wider">
                {s.dur} MIN
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

// --- Phase 2: build loadout ---
function BuildPhase({
  scenario,
  loadout,
  onChoose,
  onBack,
  onRun,
}: {
  scenario: LabScenario;
  loadout: LabLoadout;
  onChoose: (cat: LabCategoryId, cardId: string) => void;
  onBack: () => void;
  onRun: () => void;
}) {
  const result = labCompute(scenario, loadout);
  const over = result.overMass > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start fade-in">
      <div className="space-y-4">
        <div className="panel clip-notch p-5">
          <div className="flex items-center gap-2 mb-1">
            <Play size={14} className="text-[#5b8def]" />
            <h2 className="font-display text-base font-bold text-white tracking-wide">{scenario.name.toUpperCase()}</h2>
          </div>
          <p className="text-xs text-[#7a8aa3]">{scenario.why}</p>
        </div>

        {labCategories.map((cat) => {
          const Icon = categoryIcon[cat.id];
          return (
            <div key={cat.id} className="panel clip-notch p-5">
              <div className="flex items-center gap-2 mb-3">
                <Icon size={15} className="text-[#5b8def]" />
                <h3 className="font-display text-sm font-bold text-white tracking-wide">{cat.label.toUpperCase()}</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {labCards[cat.id].map((card) => {
                  const selected = loadout[cat.id] === card.id;
                  return (
                    <button
                      key={card.id}
                      onClick={() => onChoose(cat.id, card.id)}
                      className={`p-3 rounded-lg border text-left transition-all duration-150 ${
                        selected
                          ? 'border-[#5b8def] bg-[rgba(91,141,239,0.12)] shadow-[0_0_15px_rgba(91,141,239,0.2)]'
                          : 'border-[rgba(64,96,150,0.2)] bg-[rgba(64,96,150,0.04)] hover:border-[rgba(91,141,239,0.4)]'
                      }`}
                    >
                      <p className={`text-xs font-display font-semibold mb-1 ${selected ? 'text-white' : 'text-[#b0bcd0]'}`}>{card.name}</p>
                      <p className="text-[10px] text-[#7a8aa3] leading-relaxed mb-1">{card.note}</p>
                      <p className="text-[10px] text-[#d9a441] leading-relaxed mb-2">{card.con}</p>
                      <p className="text-[9px] font-mono-tech text-[#5a6a83] tracking-wider">
                        MASS {card.mass >= 0 ? `+${card.mass}` : card.mass}
                        {card.pw !== undefined && ` · PWR ${card.pw}/min`}
                        {card.eff !== undefined && ` · EFF ${Math.round(card.eff * 100)}%`}
                        {card.energyMult !== undefined && ` · PWR ×${card.energyMult}`}
                        {card.capacity !== undefined && ` · CAP ${card.capacity}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky summary */}
      <div className="lg:sticky lg:top-20 space-y-4">
        <div className="panel panel-glow clip-notch p-5">
          <p className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider mb-3">LOADOUT SUMMARY</p>
          <div className="hud-line mb-3" />
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#7a8aa3]">Total mass</span>
              <span className={`text-sm font-mono-tech font-bold ${over ? 'text-[#e05545]' : 'text-white'}`}>
                {result.mass} / {scenario.budget} {over && '· OVER'}
              </span>
            </div>
            <div className="h-1.5 bg-[rgba(64,96,150,0.15)] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, (result.mass / scenario.budget) * 100)}%`, background: over ? '#e05545' : '#5b8def' }}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#7a8aa3]">Energy demand</span>
              <span className="text-sm font-mono-tech font-bold text-[#7da5f5]">{result.energyPerMin.toFixed(2)}/min</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#7a8aa3]">EVA duration</span>
              <span className="text-sm font-mono-tech font-bold text-white">{scenario.dur} min</span>
            </div>
          </div>
          {over && (
            <p className="text-[10px] text-[#e05545] mt-3 flex items-center gap-1">
              <AlertTriangle size={10} /> Over budget: extra mass raises workload and power draw.
            </p>
          )}
        </div>

        <button
          onClick={onRun}
          className="w-full py-3.5 bg-gradient-to-r from-[#3b6cb7] to-[#5b8def] rounded-lg font-display font-bold text-white tracking-wider text-sm hover:shadow-[0_0_30px_rgba(91,141,239,0.4)] transition-all clip-notch flex items-center justify-center gap-2"
        >
          <Play size={16} /> PREDICT &amp; RUN EVA
        </button>
        <button
          onClick={onBack}
          className="w-full py-2.5 rounded-lg border border-[rgba(64,96,150,0.3)] text-xs font-display font-semibold text-[#7a8aa3] hover:text-white transition-colors flex items-center justify-center gap-2"
        >
          <ArrowLeft size={14} /> BACK TO SCENARIOS
        </button>
      </div>
    </div>
  );
}

// --- Phase 3: prediction ---
function PredictPhase({
  scenario,
  onPredict,
  onBack,
}: {
  scenario: LabScenario;
  onPredict: (cat: LabCategoryId) => void;
  onBack: () => void;
}) {
  return (
    <div className="max-w-2xl mx-auto fade-in">
      <div className="panel panel-glow clip-notch p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-white tracking-wide mb-2">PREDICT THE WEAKEST LINK</h2>
        <p className="text-sm text-[#b0bcd0] mb-4">Which system do you expect to be the weakest link on this EVA?</p>
        <div className="hud-line mb-4" />
        <p className="text-xs text-[#d9a441] mb-5 italic">{scenario.why}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {labCategories.map((cat) => {
            const Icon = categoryIcon[cat.id];
            return (
              <button
                key={cat.id}
                onClick={() => onPredict(cat.id)}
                className="flex items-center gap-2 px-4 py-3 rounded-lg border border-[rgba(64,96,150,0.25)] bg-[rgba(64,96,150,0.05)] text-xs font-display font-semibold text-[#b0bcd0] hover:border-[#5b8def] hover:text-white hover:bg-[rgba(91,141,239,0.1)] transition-all"
              >
                <Icon size={15} className="text-[#5b8def]" />
                {cat.label}
              </button>
            );
          })}
        </div>
        <button
          onClick={onBack}
          className="mt-5 text-[10px] font-mono-tech text-[#5a6a83] hover:text-white transition-colors tracking-wider flex items-center gap-1"
        >
          <ArrowLeft size={12} /> BACK TO LOADOUT
        </button>
      </div>
    </div>
  );
}

// --- Phase 4: reveal ---
function RevealPhase({
  scenario,
  loadout,
  prediction,
  onReady,
  onAdjust,
  onNewScenario,
}: {
  scenario: LabScenario;
  loadout: LabLoadout;
  prediction: LabCategoryId | null;
  onReady: (ready: boolean) => void;
  onAdjust: () => void;
  onNewScenario: () => void;
}) {
  const result = labCompute(scenario, loadout);
  const correct = prediction === result.weakest;

  // Report readiness to the parent (marks the scenario complete) once per reveal.
  useEffect(() => {
    onReady(result.ready);
    sound.play(result.ready ? 'success' : 'failure');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const qualityLabel = (q: number) => (q >= 70 ? 'Nominal' : q >= 45 ? 'Elevated' : 'Critical');
  const qualityColor = (q: number) => (q >= 70 ? '#e8c56a' : q >= 45 ? '#d9a441' : '#e05545');
  const weakestCard = labCards[result.weakest].find((c) => c.id === loadout[result.weakest])!;
  const WeakestIcon = categoryIcon[result.weakest];

  return (
    <div className="max-w-3xl mx-auto space-y-4 fade-in">
      <div className="panel panel-glow clip-notch p-6 sm:p-8 text-center border-l-4" style={{ borderLeftColor: result.ready ? '#e8c56a' : '#d9a441' }}>
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-2 mb-4 scale-in" style={{ borderColor: result.ready ? '#e8c56a' : '#d9a441', background: result.ready ? 'rgba(232,197,106,0.1)' : 'rgba(217,164,65,0.1)' }}>
          {result.ready ? <Award size={30} className="text-[#e8c56a]" /> : <AlertTriangle size={30} className="text-[#d9a441]" />}
        </div>
        <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide mb-1">
          {result.ready ? 'EVA READY' : 'NEEDS REDESIGN'}
        </h2>
        <p className="font-display text-5xl font-bold mb-2" style={{ color: result.ready ? '#e8c56a' : '#d9a441' }}>
          {result.total}%
        </p>
        <p className="text-xs text-[#5a6a83] font-mono-tech">EVA READINESS · {scenario.name.toUpperCase()}</p>

        <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border" style={{ borderColor: correct ? 'rgba(232,197,106,0.3)' : 'rgba(239,107,107,0.3)', background: correct ? 'rgba(232,197,106,0.08)' : 'rgba(239,107,107,0.08)' }}>
          {correct ? <CheckCircle2 size={14} className="text-[#e8c56a]" /> : <XCircle size={14} className="text-[#e05545]" />}
          <span className="text-xs" style={{ color: correct ? '#e8c56a' : '#e05545' }}>
            {prediction
              ? correct
                ? 'Prediction correct — you called the weakest link.'
                : `Not quite — the weakest link was ${labCategories.find((c) => c.id === result.weakest)!.label}.`
              : 'No prediction made.'}
          </span>
        </div>
      </div>

      <div className="panel clip-notch p-6">
        <h3 className="font-display text-sm font-bold text-white tracking-wide mb-4">SYSTEM QUALITY</h3>
        <div className="space-y-3">
          {labCategories.map((cat) => {
            const q = result.qualities[cat.id];
            const color = qualityColor(q);
            const Icon = categoryIcon[cat.id];
            return (
              <div key={cat.id}>
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-2">
                    <Icon size={14} style={{ color }} />
                    <span className="text-xs text-[#b0bcd0]">{cat.label}</span>
                    {result.weakest === cat.id && <span className="text-[9px] font-mono-tech text-[#e05545] tracking-wider">· WEAKEST LINK</span>}
                  </div>
                  <span className="text-xs font-mono-tech font-bold" style={{ color }}>
                    {q}% · {qualityLabel(q)}
                  </span>
                </div>
                <div className="h-2 bg-[rgba(64,96,150,0.15)] rounded-full overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${q}%`, background: color }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel clip-notch p-6 border-l-4" style={{ borderLeftColor: qualityColor(result.qualities[result.weakest]) }}>
        <div className="flex items-center gap-2 mb-3">
          <WeakestIcon size={15} style={{ color: qualityColor(result.qualities[result.weakest]) }} />
          <h3 className="font-display text-sm font-bold text-white tracking-wide">WHY THE {labCategories.find((c) => c.id === result.weakest)!.label.toUpperCase()} STRUGGLED</h3>
        </div>
        <p className="text-sm text-[#b0bcd0] leading-relaxed">
          {weakestCard.con} {scenario.why}
        </p>
        {result.co2Saturated && result.weakest === 'co2' && (
          <p className="text-xs text-[#d9a441] mt-3">The cartridge also saturated before the {scenario.dur}-minute EVA ended.</p>
        )}
        {result.overMass > 0 && (
          <p className="text-xs text-[#d9a441] mt-3">The loadout was {result.overMass} units over budget, raising workload and power draw.</p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={onAdjust}
          className="w-full py-3.5 bg-gradient-to-r from-[#3b6cb7] to-[#5b8def] rounded-lg font-display font-bold text-white tracking-wider text-sm hover:shadow-[0_0_30px_rgba(91,141,239,0.4)] transition-all clip-notch flex items-center justify-center gap-2"
        >
          <RotateCcw size={16} /> ADJUST LOADOUT
        </button>
        <button
          onClick={onNewScenario}
          className="w-full py-3.5 rounded-lg border border-[rgba(64,96,150,0.3)] font-display font-semibold text-[#7a8aa3] hover:text-white hover:border-[rgba(91,141,239,0.4)] transition-all clip-notch flex items-center justify-center gap-2 text-sm"
        >
          NEW SCENARIO
        </button>
      </div>
    </div>
  );
}
