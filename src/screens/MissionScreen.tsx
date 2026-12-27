import { useState, useCallback } from 'react';
import { useSuit } from '@/context/SuitContext';
import ConfigControls from '@/components/ConfigControls';
import CO2Alarm from '@/components/CO2Alarm';
import {
  missionLocations,
  step,
  calculateMissionScore,
  determineOutcome,
  generateDebrief,
  caps,
  createInitialMissionState,
  getActiveEvent,
  CO2_DANGER_THRESHOLD,
  SUCCESS_SCORE_THRESHOLD,
  MIN_SAMPLES_FOR_SUCCESS,
  type MissionState,
  type MissionAction,
  type MissionOutcome,
  type ScoreBreakdown,
} from '@/data/missionData';
import { sound } from '@/lib/sound';
import {
  Rocket,
  Play,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Battery,
  Wind,
  Thermometer,
  Radiation,
  Shield,
  Gauge,
  Activity,
  ChevronRight,
  AlertTriangle,
  Trophy,
  Award,
  HeartPulse,
  MapPin,
  FlaskConical,
  Eye,
  Coffee,
  Home as HomeIcon,
  Flag,
  Clock,
  FlaskRound,
  PackageCheck,
  CircleDot,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type MissionPhase = 'config' | 'active' | 'debrief';

export default function MissionScreen() {
  const { config, setProgress } = useSuit();
  const [phase, setPhase] = useState<MissionPhase>('config');
  const [missionState, setMissionState] = useState<MissionState>(createInitialMissionState());
  const [score, setScore] = useState<ScoreBreakdown | null>(null);
  const [outcome, setOutcome] = useState<MissionOutcome>('ongoing');
  const [actionMsg, setActionMsg] = useState<{ text: string; type: string } | null>(null);
  const [alarmDismissed, setAlarmDismissed] = useState(false);

  const startMission = () => {
    setMissionState(createInitialMissionState());
    setScore(null);
    setOutcome('ongoing');
    setActionMsg(null);
    setAlarmDismissed(false);
    setPhase('active');
    setProgress(60);
    sound.play('transition');
    sound.startAmbient();
  };

  const handleAction = useCallback(
    (action: MissionAction, targetLocation?: string) => {
      setMissionState((prev) => {
        if (prev.outcome !== 'ongoing') return prev;
        sound.play(action === 'collect' ? 'collect' : action === 'observe' ? 'observe' : action === 'rest' ? 'rest' : action === 'resupply' ? 'resupply' : action === 'move' || action === 'return' ? 'move' : 'click');
        const newState = step(action, prev, config, targetLocation);
        const lastEntry = newState.log[newState.log.length - 1];
        if (lastEntry) {
          setActionMsg({ text: lastEntry.detail, type: lastEntry.action === 'COLLECT' || lastEntry.action === 'RESUPPLY' ? 'success' : lastEntry.action === 'EVENT' ? 'warning' : 'info' });
        }
        const hadEvent = newState.encounteredEvents.length > prev.encounteredEvents.length;
        if (hadEvent) sound.play('event');

        if (newState.outcome === 'failure') {
          const finalOutcome: MissionOutcome = 'failure';
          setOutcome(finalOutcome);
          setScore(calculateMissionScore(newState, config, finalOutcome));
          sound.stopAmbient();
          setTimeout(() => {
            sound.play('failure');
            setPhase('debrief');
            setProgress(75);
          }, 500);
        }

        return newState;
      });
    },
    [config],
  );

  const handleEndMission = useCallback(() => {
    setMissionState((prev) => {
      if (prev.outcome !== 'ongoing') return prev;
      const potentialScore = calculateMissionScore(prev, config, 'safe_abort');
      const determined = determineOutcome(prev, potentialScore.total);
      setOutcome(determined);
      setScore(calculateMissionScore(prev, config, determined));
      sound.stopAmbient();
      setTimeout(() => {
        sound.play(determined === 'success' ? 'success' : 'transition');
        setPhase('debrief');
        if (determined === 'success') setProgress(100);
        else setProgress(85);
      }, 500);
      return prev;
    });
  }, [config]);

  const handleAbortFromAlarm = useCallback(() => {
    setMissionState((prev) => {
      if (prev.outcome !== 'ongoing') return prev;
      sound.stopAmbient();
      const afterReturn = step('return', prev, config);
      if (afterReturn.outcome === 'failure') {
        setOutcome('failure');
        setScore(calculateMissionScore(afterReturn, config, 'failure'));
        setTimeout(() => {
          setPhase('debrief');
          setProgress(75);
        }, 500);
        return afterReturn;
      }
      const safeAbort: MissionOutcome = 'safe_abort';
      setOutcome(safeAbort);
      setScore(calculateMissionScore(afterReturn, config, safeAbort));
      setTimeout(() => {
        setPhase('debrief');
        setProgress(85);
      }, 500);
      return afterReturn;
    });
  }, [config]);

  const tryAgain = () => {
    setMissionState(createInitialMissionState());
    setScore(null);
    setOutcome('ongoing');
    setActionMsg(null);
    setAlarmDismissed(false);
    setPhase('config');
    setProgress(55);
    sound.play('transition');
  };

  return (
    <div className="min-h-screen pt-20 pb-12 px-4 sm:px-6 grid-overlay">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 fade-in">
          <div className="flex items-center gap-2 mb-1">
            <Rocket size={16} className="text-[#5b8def]" />
            <span className="text-[11px] font-mono-tech text-[#5a6a83] tracking-widest">MISSION SIMULATION</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">DESIGN YOUR MISSION</h1>
          <p className="text-sm text-[#7a8aa3] mt-1">
            Configure the suit, then explore Mars. Collect samples, manage resources, and return safely.
          </p>
        </div>

        {phase === 'config' && <div key="config" className="fade-in"><ConfigPhase config={config} onStart={startMission} /></div>}
        {phase === 'active' && (
          <div key="active" className="fade-in">
            <ActivePhase state={missionState} config={config} onAction={handleAction} onEndMission={handleEndMission} actionMsg={actionMsg} />
            <CO2Alarm
              co2Level={missionState.co2}
              isActive={phase === 'active' && missionState.outcome === 'ongoing' && !alarmDismissed}
              onAbort={handleAbortFromAlarm}
              onDismiss={() => setAlarmDismissed(true)}
            />
          </div>
        )}
        {phase === 'debrief' && score && (
          <div key="debrief" className="fade-in">
            <DebriefPhase state={missionState} score={score} outcome={outcome} config={config} onTryAgain={tryAgain} />
          </div>
        )}
      </div>
    </div>
  );
}

// --- Config Phase ---
function ConfigPhase({ config, onStart }: { config: ReturnType<typeof useSuit>['config']; onStart: () => void }) {
  const c = caps(config);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6 items-start fade-in">
      <div className="space-y-4">
        <div className="panel panel-glow clip-notch p-6">
          <h3 className="font-display text-base font-bold text-white tracking-wide mb-3">MISSION BRIEFING</h3>
          <div className="hud-line mb-4" />
          <div className="space-y-4 text-sm text-[#b0bcd0] leading-relaxed">
            <p>
              <span className="text-[#5b8def] font-display font-semibold">OBJECTIVE:</span> Collect at least{' '}
              <span className="text-[#e8c56a] font-semibold">4 samples</span> (from either or both sites) and end the mission at the habitat with a performance score of{' '}
              <span className="text-[#e8c56a] font-semibold">{SUCCESS_SCORE_THRESHOLD}% or more</span>. Visiting both sites and observing boosts your science score.
            </p>
            <p>
              <span className="text-[#d9a441] font-display font-semibold">CHALLENGE:</span> Two random hazards will strike mid-mission (dust storm, cold snap, or solar flare — two of the three will appear). You can also resupply{' '}
              <span className="text-white font-semibold">once</span> at the habitat to restore oxygen and energy. Manage fatigue, thermal state, CO₂, and radiation — and end the mission at the habitat when you are ready.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
            <ResourceCard icon={Wind} label="OXYGEN" value="100%" color="#e8c56a" />
            <ResourceCard icon={Battery} label="ENERGY" value="100%" color="#5b8def" />
            <ResourceCard icon={FlaskRound} label="CO₂" value="0%" color="#e8c56a" />
            <ResourceCard icon={Activity} label="FATIGUE" value="0%" color="#e8c56a" />
          </div>
        </div>

        <div className="panel clip-notch p-5">
          <p className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider mb-3">MISSION DESTINATIONS</p>
          <div className="space-y-3">
            {missionLocations.map((loc) => (
              <div key={loc.id} className="flex items-start gap-3">
                <MapPin size={14} className="text-[#5b8def] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-display font-semibold text-white">{loc.name}</p>
                  <p className="text-[11px] text-[#7a8aa3]">{loc.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel clip-notch p-5">
          <p className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider mb-3">SUIT CAPABILITY PREVIEW</p>
          <div className="grid grid-cols-2 gap-3">
            <CapabilityMetric label="COOLING EFF." value={`${Math.round(c.coolingEff * 100)}%`} />
            <CapabilityMetric label="CO₂ REMOVAL EFF." value={`${Math.round(c.co2Eff * 100)}%`} />
            <CapabilityMetric label="ENV. PROTECTION" value={`${Math.round(c.protEff * 100)}%`} />
            <CapabilityMetric label="SUIT STIFFNESS" value={`×${c.suitStiffness.toFixed(2)}`} />
            <CapabilityMetric label="EFF. SUIT MASS" value={`${Math.round(c.effectiveMass)} units`} />
            <CapabilityMetric label="ENERGY DEMAND/min" value={`${(c.coolingEnergyPerMin + c.co2EnergyPerMin + c.protEnergyPerMin).toFixed(2)}`} />
          </div>
          <p className="text-[10px] text-[#5a6a83] mt-3 leading-relaxed">
            Relative educational estimates — not engineering specifications. Pressure affects stiffness: too low or too high makes every action harder.
          </p>
        </div>

        <button
          onClick={onStart}
          className="w-full group relative inline-flex items-center justify-center gap-2 py-4 bg-gradient-to-r from-[#3b6cb7] to-[#5b8def] rounded-lg font-display font-bold text-white tracking-wider text-sm transition-all duration-200 hover:shadow-[0_0_30px_rgba(91,141,239,0.4)] hover:scale-[1.01] active:scale-[0.99] clip-notch"
        >
          <Play size={18} />
          START MISSION
          <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform" />
        </button>
      </div>

      <div className="lg:sticky lg:top-20">
        <ConfigControls />
      </div>
    </div>
  );
}

// --- Active Mission Phase ---
function ActivePhase({
  state,
  config,
  onAction,
  onEndMission,
  actionMsg,
}: {
  state: MissionState;
  config: ReturnType<typeof useSuit>['config'];
  onAction: (action: MissionAction, target?: string) => void;
  onEndMission: () => void;
  actionMsg: { text: string; type: string } | null;
}) {
  const currentLoc = missionLocations.find((l) => l.id === state.currentLocation)!;
  const activeEvent = getActiveEvent(state);
  const projected = calculateMissionScore(state, config, 'safe_abort');
  const atHabitat = state.currentLocation === 'habitat';

  const astronautStatus = (): { label: string; color: string } => {
    const dangers = [
      state.o2 < 20,
      state.energy < 20,
      state.fatigue > 80,
      state.co2 > CO2_DANGER_THRESHOLD,
      state.thermal > 85 || state.thermal < 15,
      state.radiation > 80,
    ].filter(Boolean).length;
    if (dangers >= 2) return { label: 'CRITICAL', color: '#e05545' };
    if (dangers >= 1) return { label: 'CAUTION', color: '#d9a441' };
    return { label: 'STABLE', color: '#e8c56a' };
  };
  const status = astronautStatus();

  const tasks = [
    { id: 'samples', label: `Collect ${MIN_SAMPLES_FOR_SUCCESS}+ samples (${state.samples} so far)`, done: state.samples >= MIN_SAMPLES_FOR_SUCCESS },
    { id: 'habitat', label: 'Be at the habitat to end the mission', done: atHabitat },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="space-y-4">
        {/* Active event banner */}
        {activeEvent && (
          <div className="panel clip-notch p-4 border-l-4 border-[#d9a441] bg-[rgba(217,164,65,0.08)]">
            <div className="flex items-center gap-2 mb-1">
              <AlertTriangle size={15} className="text-[#d9a441]" />
              <span className="text-sm font-display font-bold text-[#d9a441] tracking-wide">{activeEvent.name.toUpperCase()} ACTIVE</span>
              <span className="text-[10px] font-mono-tech text-[#7a8aa3] ml-auto">
                ~{Math.max(0, Math.ceil(activeEvent.endMinute - state.time))} min remaining
              </span>
            </div>
            <p className="text-xs text-[#b0bcd0]">{activeEvent.description}</p>
          </div>
        )}

        {/* Mission map */}
        <div className="panel panel-glow clip-notch p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider">MARS SURFACE MAP</span>
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider">
              <Clock size={10} className="inline mr-1" />
              {state.time} MIN
            </span>
          </div>

          <div className="relative w-full aspect-[4/3] rounded-lg border border-[rgba(91,141,239,0.2)] bg-[rgba(20,12,8,0.4)] overflow-hidden">
            <div className="absolute inset-0 opacity-30" style={{ background: 'radial-gradient(ellipse at 40% 60%, #6a3020 0%, #3a1a0a 50%, #1a0a05 100%)' }} />

            {missionLocations.map((loc) => {
              const isCurrent = loc.id === state.currentLocation;
              return (
                <button
                  key={loc.id}
                  onClick={() => loc.id !== state.currentLocation && onAction('move', loc.id)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group"
                  style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                  disabled={isCurrent}
                >
                  <span className={`absolute inset-0 rounded-full ${isCurrent ? 'border-[#5b8def]' : 'border-[#d9a441]'} border-2 animate-pulse-ring`} />
                  <span
                    className={`relative flex items-center justify-center w-8 h-8 rounded-full border-2 transition-all ${
                      isCurrent ? 'bg-[#5b8def] border-[#7da5f5] scale-110' : 'bg-[rgba(13,20,40,0.9)] border-[#d9a441] hover:bg-[rgba(232,112,74,0.3)]'
                    }`}
                    style={{ boxShadow: '0 0 10px rgba(91,141,239,0.4)' }}
                  >
                    <MapPin size={14} className="text-white" />
                  </span>
                  <span
                    className={`absolute top-10 left-1/2 -translate-x-1/2 whitespace-nowrap text-[10px] font-display font-semibold tracking-wider transition-opacity ${
                      isCurrent ? 'opacity-100 text-[#5b8def]' : 'opacity-70 text-[#b0bcd0] group-hover:opacity-100'
                    }`}
                  >
                    {loc.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Current location + actions */}
        <div className="panel clip-notch p-5">
          <div className="flex items-center gap-2 mb-3">
            <MapPin size={15} className="text-[#5b8def]" />
            <span className="text-sm font-display font-bold text-white tracking-wide">CURRENT LOCATION: {currentLoc.name.toUpperCase()}</span>
          </div>
          <p className="text-xs text-[#7a8aa3] mb-4">{currentLoc.description}</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {!atHabitat && (
              <ActionButton
                icon={FlaskConical}
                label={(state.siteSamples[state.currentLocation] ?? 0) >= currentLoc.capacity ? 'SITE DEPLETED' : 'COLLECT SAMPLE'}
                onClick={() => onAction('collect')}
                color="#e8c56a"
                disabled={(state.siteSamples[state.currentLocation] ?? 0) >= currentLoc.capacity}
              />
            )}
            {!atHabitat && (
              <ActionButton
                icon={Eye}
                label="OBSERVE"
                onClick={() => onAction('observe')}
                color="#5b8def"
                disabled={state.observedSites.includes(state.currentLocation)}
              />
            )}
            <ActionButton icon={Coffee} label="REST" onClick={() => onAction('rest')} color="#d9a441" />
            {!atHabitat && <ActionButton icon={HomeIcon} label="RETURN TO HABITAT" onClick={() => onAction('return')} color="#5b8def" />}
            {atHabitat && (
              <ActionButton
                icon={PackageCheck}
                label={state.resupplyUsed ? 'RESUPPLY USED' : 'RESUPPLY'}
                onClick={() => onAction('resupply')}
                color={state.resupplyUsed ? '#5a6a83' : '#e8c56a'}
                disabled={state.resupplyUsed}
              />
            )}
            {atHabitat && (
              <ActionButton icon={Flag} label="END MISSION" onClick={onEndMission} color="#f0d68a" />
            )}
          </div>

          {actionMsg && (
            <div
              className="mt-4 p-3 rounded-lg border text-xs scale-in"
              style={{
                borderColor: actionMsg.type === 'success' ? 'rgba(232,197,106,0.3)' : actionMsg.type === 'warning' ? 'rgba(217,164,65,0.3)' : 'rgba(91,141,239,0.3)',
                background: actionMsg.type === 'success' ? 'rgba(232,197,106,0.08)' : actionMsg.type === 'warning' ? 'rgba(217,164,65,0.08)' : 'rgba(91,141,239,0.08)',
              }}
            >
              <p style={{ color: actionMsg.type === 'success' ? '#e8c56a' : actionMsg.type === 'warning' ? '#d9a441' : '#7da5f5' }}>{actionMsg.text}</p>
            </div>
          )}
        </div>

        {/* Projected score */}
        <div className="panel clip-notch p-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider">PROJECTED SCORE (if ending now)</span>
            <span className="text-xs font-mono-tech font-bold" style={{ color: projected.total >= SUCCESS_SCORE_THRESHOLD ? '#e8c56a' : '#d9a441' }}>
              {projected.total}%
            </span>
          </div>
          <div className="relative h-2 bg-[rgba(64,96,150,0.15)] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, projected.total)}%`, background: projected.total >= SUCCESS_SCORE_THRESHOLD ? '#e8c56a' : '#d9a441' }}
            />
            <div className="absolute top-0 bottom-0 w-px bg-white/60" style={{ left: `${SUCCESS_SCORE_THRESHOLD}%` }} />
          </div>
          <p className="text-[10px] text-[#5a6a83] mt-1.5">Success threshold: {SUCCESS_SCORE_THRESHOLD}%</p>
        </div>

        {/* Mission log */}
        <div className="panel clip-notch p-5">
          <p className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider mb-3">MISSION LOG</p>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {state.log.length === 0 ? (
              <p className="text-xs text-[#5a6a83] italic">No actions yet. Select a destination on the map or take an action above.</p>
            ) : (
              state.log
                .slice(-8)
                .reverse()
                .map((entry, i) => (
                  <div key={i} className="flex items-start gap-3 text-xs">
                    <span
                      className={`font-mono-tech shrink-0 ${
                        entry.action === 'CRITICAL' ? 'text-[#e05545]' : entry.action === 'COLLECT' ? 'text-[#e8c56a]' : entry.action === 'EVENT' ? 'text-[#d9a441]' : 'text-[#5a6a83]'
                      }`}
                    >
                      {entry.action === 'CRITICAL' ? 'X' : entry.action === 'COLLECT' ? '+' : entry.action === 'EVENT' ? '!' : '>'}
                    </span>
                    <div>
                      <p className="text-[#b0bcd0]">{entry.detail}</p>
                      <p className="text-[10px] text-[#5a6a83] font-mono-tech">T+{entry.time}min</p>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      </div>

      {/* Right: telemetry */}
      <div className="lg:sticky lg:top-20 space-y-4">
        <div className="panel panel-glow clip-notch p-5">
          <div className="flex items-center gap-2 mb-4">
            <Activity size={15} className="text-[#5b8def]" />
            <span className="text-sm font-display font-bold text-white tracking-wide">MISSION RESOURCES</span>
          </div>
          <div className="hud-line mb-4" />

          <div className="space-y-3">
            <ResourceBar icon={Wind} label="OXYGEN" value={Math.round(state.o2)} color="#e8c56a" critical={state.o2 < 20} />
            <ResourceBar icon={Battery} label="ENERGY" value={Math.round(state.energy)} color="#5b8def" critical={state.energy < 20} />
            <ResourceBar icon={FlaskRound} label="CO₂ LEVEL" value={Math.round(state.co2)} color="#d9a441" critical={state.co2 >= CO2_DANGER_THRESHOLD} inverted />
            <ResourceBar icon={HeartPulse} label="FATIGUE" value={Math.round(state.fatigue)} color="#d9a441" critical={state.fatigue > 80} inverted />
          </div>
        </div>

        <div className="panel clip-notch p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider">ASTRONAUT STATUS</span>
            <span className="text-xs font-display font-bold" style={{ color: status.color }}>
              {status.label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <MiniMetric icon={Thermometer} label="THERMAL" value={`${Math.round(state.thermal)}%`} danger={state.thermal > 80 || state.thermal < 20} />
            <MiniMetric icon={Radiation} label="RADIATION" value={`${Math.round(state.radiation)}%`} danger={state.radiation > 70} />
            <MiniMetric icon={Shield} label="DUST" value={`${Math.round(state.dust)}%`} danger={state.dust > 70} />
            <MiniMetric icon={CircleDot} label="RADIATION DOSE" value={state.radiation > 100 ? 'OVER 100' : `${Math.round(state.radiation)}`} danger={state.radiation >= 100} />
          </div>
        </div>

        {/* Objectives checklist */}
        <div className="panel clip-notch p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 size={13} className="text-[#e8c56a]" />
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider">OBJECTIVES</span>
            <span className="text-[10px] font-mono-tech text-[#7da5f5] ml-auto">
              {tasks.filter((t) => t.done).length}/{tasks.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {tasks.map((task) => (
              <div key={task.id} className="flex items-center gap-2">
                <span className={`flex items-center justify-center w-3.5 h-3.5 rounded-full border shrink-0 transition-all ${task.done ? 'bg-[#e8c56a] border-[#e8c56a]' : 'border-[rgba(64,96,150,0.4)]'}`}>
                  {task.done && <CheckCircle2 size={9} className="text-[#03050d]" />}
                </span>
                <span className={`text-[11px] transition-colors ${task.done ? 'text-[#e8c56a] line-through' : 'text-[#7a8aa3]'}`}>{task.label}</span>
              </div>
            ))}
          </div>
          <div className="hud-line my-3" />
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[9px] font-mono-tech text-[#5a6a83]">MINERAL</p>
              <p className="text-xs font-mono-tech font-bold text-[#7da5f5]">{state.mineral}</p>
            </div>
            <div>
              <p className="text-[9px] font-mono-tech text-[#5a6a83]">CORE</p>
              <p className="text-xs font-mono-tech font-bold text-[#7da5f5]">{state.core}</p>
            </div>
            <div>
              <p className="text-[9px] font-mono-tech text-[#5a6a83]">OBSERVED</p>
              <p className="text-xs font-mono-tech font-bold text-[#7da5f5]">{state.observedSites.length}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- Debrief Phase ---
function DebriefPhase({
  state,
  score,
  outcome,
  config,
  onTryAgain,
}: {
  state: MissionState;
  score: ScoreBreakdown;
  outcome: MissionOutcome;
  config: ReturnType<typeof useSuit>['config'];
  onTryAgain: () => void;
}) {
  const debriefText = generateDebrief(state, outcome, config);

  const headerConfig = {
    success: { icon: CheckCircle2, color: '#e8c56a', title: 'MISSION SUCCESS', desc: 'The astronaut completed the mission and returned safely.' },
    safe_abort: { icon: Shield, color: '#5b8def', title: 'SAFE ABORT', desc: 'A responsible safety decision, but the mission objectives were not fully completed.' },
    failure: { icon: XCircle, color: '#e05545', title: 'MISSION FAILED', desc: 'A critical condition was reached. The astronaut did not complete the mission safely.' },
    ongoing: { icon: Shield, color: '#5b8def', title: 'MISSION IN PROGRESS', desc: '' },
  }[outcome];

  const Icon = headerConfig.icon;

  return (
    <div className="fade-in max-w-3xl mx-auto space-y-4">
      <div className="panel panel-glow clip-notch p-6 sm:p-8 text-center border-l-4" style={{ borderLeftColor: headerConfig.color }}>
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full border-2 mb-4 scale-in" style={{ borderColor: headerConfig.color, background: `${headerConfig.color}1a` }}>
          <Icon size={32} style={{ color: headerConfig.color }} />
        </div>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide mb-2">{headerConfig.title}</h2>
        <p className="text-sm text-[#b0bcd0]">{headerConfig.desc}</p>
        <div className="mt-6">
          <div className="flex items-center justify-center gap-2 mb-2">
            <Trophy size={18} className="text-[#f0d68a]" />
            <span className="text-[10px] font-mono-tech text-[#5a6a83] tracking-widest">MISSION PERFORMANCE</span>
          </div>
          <p className="font-display text-5xl font-bold" style={{ color: headerConfig.color }}>
            {score.total}%
          </p>
          {outcome === 'success' && <p className="text-[10px] font-mono-tech text-[#5a6a83] mt-1">SUCCESS THRESHOLD: {SUCCESS_SCORE_THRESHOLD}%</p>}
        </div>
      </div>

      <div className="panel clip-notch p-6 border-l-4" style={{ borderLeftColor: headerConfig.color }}>
        <div className="flex items-center gap-2 mb-3">
          <Award size={15} style={{ color: headerConfig.color }} />
          <h3 className="font-display text-sm font-bold text-white tracking-wide">MISSION DEBRIEF</h3>
        </div>
        <p className="text-sm text-[#b0bcd0] leading-relaxed">{debriefText}</p>
      </div>

      <div className="panel clip-notch p-6">
        <h3 className="font-display text-sm font-bold text-white tracking-wide mb-4">PERFORMANCE BREAKDOWN</h3>
        <div className="space-y-3">
          <ScoreBar label="Science Return" value={score.science} icon={FlaskConical} />
          <ScoreBar label="Life Support & Crew State" value={score.lifeSupport} icon={Wind} />
          <ScoreBar label="Energy Reserve" value={score.energyReserve} icon={Battery} />
          <ScoreBar label="Thermal Control" value={score.thermalControl} icon={Thermometer} />
          <ScoreBar label="Radiation & Dust Exposure" value={score.radiationDust} icon={Radiation} />
          <ScoreBar label="Design Efficiency" value={score.designEfficiency} icon={Gauge} />
        </div>
      </div>

      <div className="panel clip-notch p-6">
        <p className="text-[10px] font-mono-tech text-[#5a6a83] tracking-wider mb-3">MISSION LOG</p>
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {state.log.map((entry, i) => (
            <div key={i} className="flex items-start gap-3 text-xs">
              <span
                className={`font-mono-tech shrink-0 ${
                  entry.action === 'CRITICAL' ? 'text-[#e05545]' : entry.action === 'COLLECT' ? 'text-[#e8c56a]' : entry.action === 'EVENT' ? 'text-[#d9a441]' : 'text-[#5a6a83]'
                }`}
              >
                {entry.action === 'CRITICAL' ? 'X' : entry.action === 'COLLECT' ? '+' : entry.action === 'EVENT' ? '!' : '>'}
              </span>
              <div>
                <p className="text-[#b0bcd0]">{entry.detail}</p>
                <p className="text-[10px] text-[#5a6a83] font-mono-tech">T+{entry.time}min</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <button
        onClick={onTryAgain}
        className="w-full py-4 bg-gradient-to-r from-[#3b6cb7] to-[#5b8def] rounded-lg font-display font-bold text-white tracking-wider text-sm hover:shadow-[0_0_30px_rgba(91,141,239,0.4)] transition-all clip-notch flex items-center justify-center gap-2"
      >
        <RotateCcw size={18} />
        MODIFY CONFIGURATION
      </button>
    </div>
  );
}

// --- Small components ---
function ResourceCard({ icon: Icon, label, value, color }: { icon: LucideIcon; label: string; value: string; color: string }) {
  return (
    <div className="border border-[rgba(64,96,150,0.2)] rounded-lg p-3 bg-[rgba(64,96,150,0.05)] text-center">
      <Icon size={18} className="mx-auto mb-1" style={{ color }} />
      <p className="text-[9px] font-mono-tech text-[#5a6a83] tracking-wider">{label}</p>
      <p className="text-sm font-display font-bold text-white">{value}</p>
    </div>
  );
}

function CapabilityMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-[rgba(64,96,150,0.15)] rounded-md px-3 py-2 bg-[rgba(64,96,150,0.03)]">
      <p className="text-[9px] font-mono-tech text-[#5a6a83] tracking-wider">{label}</p>
      <p className="text-sm font-mono-tech font-bold text-[#7da5f5]">{value}</p>
    </div>
  );
}

function ResourceBar({ icon: Icon, label, value, color, critical, inverted }: { icon: LucideIcon; label: string; value: number; color: string; critical: boolean; inverted?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  const displayColor = critical ? '#e05545' : inverted && v > 60 ? '#d9a441' : color;
  return (
    <div className="border border-[rgba(64,96,150,0.2)] rounded-lg p-3 bg-[rgba(64,96,150,0.05)]">
      <div className="flex items-center gap-2 mb-2">
        <Icon size={14} style={{ color: displayColor }} />
        <span className="text-[9px] font-mono-tech text-[#5a6a83] tracking-wider">{label}</span>
        <span className="text-xs font-mono-tech font-bold text-white ml-auto">{v}%</span>
      </div>
      <div className="h-1.5 bg-[rgba(64,96,150,0.15)] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${v}%`, background: displayColor }} />
      </div>
    </div>
  );
}

function MiniMetric({ icon: Icon, label, value, danger }: { icon: LucideIcon; label: string; value: string; danger: boolean }) {
  return (
    <div className="border border-[rgba(64,96,150,0.15)] rounded-md px-2 py-2 bg-[rgba(64,96,150,0.03)] text-center">
      <Icon size={12} className="mx-auto mb-0.5" style={{ color: danger ? '#e05545' : '#5a6a83' }} />
      <p className="text-[8px] font-mono-tech text-[#5a6a83] tracking-wider">{label}</p>
      <p className="text-[10px] font-mono-tech font-bold" style={{ color: danger ? '#e05545' : '#b0bcd0' }}>
        {value}
      </p>
    </div>
  );
}

function ActionButton({ icon: Icon, label, onClick, color, disabled }: { icon: LucideIcon; label: string; onClick: () => void; color: string; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg text-[11px] font-display font-semibold tracking-wide transition-all border ${disabled ? 'opacity-40 cursor-not-allowed' : 'hover:scale-[1.02] active:scale-[0.98]'}`}
      style={{
        borderColor: `${color}40`,
        background: `${color}15`,
        color,
      }}
    >
      <Icon size={13} />
      {label}
    </button>
  );
}

function ScoreBar({ label, value, icon: Icon }: { label: string; value: number; icon: LucideIcon }) {
  const color = value >= 70 ? '#e8c56a' : value >= 40 ? '#d9a441' : '#e05545';
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex items-center gap-2">
          <Icon size={14} style={{ color }} />
          <span className="text-xs text-[#b0bcd0]">{label}</span>
        </div>
        <span className="text-xs font-mono-tech font-bold" style={{ color }}>
          {value}%
        </span>
      </div>
      <div className="h-2 bg-[rgba(64,96,150,0.15)] rounded-full overflow-hidden">
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      </div>
    </div>
  );
}
