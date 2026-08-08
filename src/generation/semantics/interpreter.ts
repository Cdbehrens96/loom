import type { SemanticField, Seed } from '../../domain/types';
import { SeededRandom, deriveSeed } from '../../utils/seededRandom';

type SemanticVocabulary = Omit<SemanticField, 'subject' | 'invisibleSubject' | 'literalism'>;

const VOCABULARY: Record<string, Partial<SemanticVocabulary>> = {
  abandoned: { forces: ['erosion', 'structural memory'], tensions: ['accessibility versus decay'], materials: ['dust', 'rust', 'concrete'], absences: ['the people who left'], physicalLaws: ['memory accumulates where movement stops'] },
  city: { forces: ['interrupted movement', 'dormant signal'], tensions: ['infrastructure versus vegetal return'], transformations: ['corridors become roots'], materials: ['concrete', 'wire', 'glass'], motifs: ['junction', 'blocked passage'], physicalLaws: ['signal follows conductive paths'] },
  forest: { forces: ['growth', 'competition', 'moisture'], tensions: ['shelter versus overcrowding'], transformations: ['silence becomes canopy'], materials: ['soil', 'water', 'bark'], absences: ['straight lines'], motifs: ['branching', 'understory'], physicalLaws: ['curiosity migrates toward contrast'] },
  memory: { forces: ['retention', 'fading', 'return'], tensions: ['evidence versus invention'], transformations: ['fragments become a map'], materials: ['ash', 'paper', 'signal'], temporalStates: ['afterimage', 'latency'], absences: ['the original moment'], motifs: ['echo', 'gap'], physicalLaws: ['memory accumulates and distorts'] },
  machine: { forces: ['processing', 'pressure', 'feedback'], tensions: ['control versus failure'], transformations: ['fault becomes rhythm'], materials: ['metal', 'current', 'oil'], motifs: ['junction', 'pulse'], physicalLaws: ['noise dissolves borders'] },
  ocean: { forces: ['tide', 'surrender', 'depth'], tensions: ['surface versus abyss'], transformations: ['distance becomes current'], materials: ['salt', 'foam', 'blue silence'], absences: ['the shore'], motifs: ['wave', 'drift'], physicalLaws: ['flow bends around what resists it'] },
  dream: { forces: ['association', 'desire', 'displacement'], tensions: ['recognition versus impossibility'], transformations: ['a threshold becomes a room'], materials: ['shadow', 'light', 'soft noise'], temporalStates: ['loop', 'premonition'], absences: ['causality'], motifs: ['door', 'double'], physicalLaws: ['dream ignores gravity'] },
  ritual: { forces: ['invocation', 'repetition', 'release'], tensions: ['obedience versus transformation'], transformations: ['a mark becomes a promise'], materials: ['ash', 'thread', 'gold'], motifs: ['threshold', 'circle'], physicalLaws: ['repetition increases pressure'] },
  signal: { forces: ['transmission', 'interference', 'attention'], tensions: ['message versus noise'], transformations: ['distance becomes pulse'], materials: ['wave', 'static', 'wire'], temporalStates: ['latency', 'pulse'], motifs: ['carrier', 'interruption'], physicalLaws: ['signal follows conductive paths'] },
  garden: { forces: ['cultivation', 'return', 'entanglement'], tensions: ['design versus wildness'], transformations: ['machine becomes habitat'], materials: ['leaf', 'soil', 'copper'], motifs: ['vine', 'seed'], physicalLaws: ['growth routes itself through pressure'] },
  archive: { forces: ['classification', 'preservation', 'loss'], tensions: ['order versus omission'], transformations: ['catalogue becomes constellation'], materials: ['paper', 'ink', 'dust'], absences: ['the unrecorded'], motifs: ['index', 'fragment'], physicalLaws: ['what is repeated becomes law'] },
  fire: { forces: ['heat', 'consumption', 'renewal'], tensions: ['destruction versus emergence'], transformations: ['ash becomes soil'], materials: ['ember', 'char', 'smoke'], temporalStates: ['flare', 'decay'], physicalLaws: ['fire spreads uphill'] },
};

const DEFAULTS: SemanticVocabulary = {
  forces: ['attention', 'drift', 'pressure'],
  tensions: ['presence versus absence', 'order versus change'],
  transformations: ['fragments become relations', 'silence becomes texture'],
  materials: ['ink', 'dust', 'signal', 'shadow'],
  temporalStates: ['afterimage', 'waiting', 'recurrence'],
  absences: ['the obvious answer'],
  motifs: ['threshold', 'echo', 'interruption'],
  physicalLaws: ['contrast attracts attention', 'repetition gathers meaning'],
};

function unique(values: string[], limit: number): string[] {
  return [...new Set(values.filter(Boolean))].slice(0, limit);
}

export function interpretSubject(subject: string, seed: Seed): SemanticField {
  const normalized = subject.trim() || 'the Quilt Protocol awakening';
  const tokens = normalized.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const random = new SeededRandom(deriveSeed(seed, 'semantic-field'));
  const collected: Record<keyof SemanticVocabulary, string[]> = {
    forces: [], tensions: [], transformations: [], materials: [], temporalStates: [], absences: [], motifs: [], physicalLaws: [],
  };
  for (const token of tokens) {
    const match = VOCABULARY[token];
    if (!match) continue;
    for (const key of Object.keys(collected) as (keyof SemanticVocabulary)[]) {
      collected[key].push(...(match[key] ?? []));
    }
  }
  for (const key of Object.keys(collected) as (keyof SemanticVocabulary)[]) {
    collected[key].push(...DEFAULTS[key]);
    collected[key] = unique(random.shuffle(collected[key]), key === 'materials' ? 5 : 4);
  }
  const invisibleSubject = collected.forces.slice(0, 2).join(' / ');
  return {
    subject: normalized,
    invisibleSubject,
    ...collected,
    literalism: /^(a |the )?(portrait|landscape|city|forest|machine|person)\b/i.test(normalized) ? 0.18 : 0.1,
  };
}
