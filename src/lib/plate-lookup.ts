type FipeVersion = { code: string; label: string; value: number | null; valueText: string };

export type PlateLookup = {
  plate: string;
  brand: string;
  model: string;
  version: string;
  manufactureYear: string;
  modelYear: string;
  color: string;
  fuel: string;
  fipeReference: string;
  fipe: number | null;
  fipeCode: string;
  fipeText: string;
  versions: FipeVersion[];
};

const words = (text: string) => new Set(text.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^A-Z0-9.]+/).filter(Boolean));

// Quando a consulta devolve várias versões FIPE, escolhe a mais parecida com a descrição do veículo.
// Em empate, vale a primeira da lista; só considera versões com valor.
export function pickFipeVersion(versions: FipeVersion[], description: string): FipeVersion | null {
  const priced = versions.filter(option => option.value !== null);
  if (!priced.length) return null;
  const target = words(description);
  let best = priced[0], bestScore = -1;
  for (const option of priced) {
    const score = [...words(option.label)].filter(word => target.has(word)).length;
    if (score > bestScore) { best = option; bestScore = score; }
  }
  return best;
}

export function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[\s-]/g, '');
}
