export interface EcoInfo {
  name: string;
  family: string;
}

/**
 * Curated ECO catalog mapping standard ECO prefixes / codes to descriptive
 * names and high-level opening families for grouping and filtering.
 */
const ECO_EXACT_MAP: Record<string, EcoInfo> = {
  A00: { name: "Abertura Irregular", family: "Aberturas de Flanco" },
  A01: { name: "Ataque Nimzowitsch-Larsen", family: "Aberturas de Flanco" },
  A02: { name: "Abertura Bird", family: "Abertura Bird" },
  A03: { name: "Abertura Bird", family: "Abertura Bird" },
  A04: { name: "Abertura Réti", family: "Abertura Réti" },
  A05: { name: "Abertura Réti", family: "Abertura Réti" },
  A06: { name: "Abertura Réti", family: "Abertura Réti" },
  A07: { name: "Ataque Índio do Rei", family: "Ataque Índio do Rei" },
  A08: { name: "Ataque Índio do Rei", family: "Ataque Índio do Rei" },
  A09: { name: "Abertura Réti", family: "Abertura Réti" },
  A10: { name: "Abertura Inglesa", family: "Abertura Inglesa" },
  A13: { name: "Abertura Inglesa (Agincourt)", family: "Abertura Inglesa" },
  A15: { name: "Abertura Inglesa (Anglo-Índia)", family: "Abertura Inglesa" },
  A20: { name: "Abertura Inglesa (Siciliana Invertida)", family: "Abertura Inglesa" },
  A30: { name: "Abertura Inglesa Simétrica", family: "Abertura Inglesa" },
  A40: { name: "Peão da Dama", family: "Peão da Dama" },
  A41: { name: "Defesa Moderna / Peão da Dama", family: "Defesa Moderna" },
  A43: { name: "Defesa Benoni Antiga", family: "Defesa Benoni" },
  A44: { name: "Defesa Benoni Antiga", family: "Defesa Benoni" },
  A45: { name: "Ataque Trompowsky / Índia", family: "Sistema Londres / Trompowsky" },
  A46: { name: "Peão da Dama (Torre / Londres)", family: "Sistema Londres / Torre" },
  A48: { name: "Sistema Londres / Índia do Rei", family: "Sistema Londres / Torre" },
  A50: { name: "Defesa Índia", family: "Defesas Índias" },
  A52: { name: "Gambito de Budapeste", family: "Gambito de Budapeste" },
  A53: { name: "Defesa Índia Antiga", family: "Defesas Índias" },
  A56: { name: "Defesa Benoni", family: "Defesa Benoni" },
  A57: { name: "Gambito Benko", family: "Defesa Benoni" },
  A58: { name: "Gambito Benko", family: "Defesa Benoni" },
  A59: { name: "Gambito Benko", family: "Defesa Benoni" },
  A60: { name: "Defesa Benoni Moderna", family: "Defesa Benoni" },
  A65: { name: "Defesa Benoni Moderna", family: "Defesa Benoni" },
  A70: { name: "Defesa Benoni Clássica", family: "Defesa Benoni" },
  A80: { name: "Defesa Holandesa", family: "Defesa Holandesa" },
  B00: { name: "Defesa Peão do Rei Irregular", family: "Semiabertas" },
  B01: { name: "Defesa Escandinava", family: "Defesa Escandinava" },
  B02: { name: "Defesa Alekhine", family: "Defesa Alekhine" },
  B06: { name: "Defesa Moderna (Robatsch)", family: "Defesa Moderna" },
  B07: { name: "Defesa Pirc", family: "Defesa Pirc" },
  B10: { name: "Defesa Caro-Kann", family: "Defesa Caro-Kann" },
  B12: { name: "Defesa Caro-Kann (Avanço)", family: "Defesa Caro-Kann" },
  B13: { name: "Defesa Caro-Kann (Trocas)", family: "Defesa Caro-Kann" },
  B14: { name: "Defesa Caro-Kann (Ataque Panov)", family: "Defesa Caro-Kann" },
  B15: { name: "Defesa Caro-Kann (Principal)", family: "Defesa Caro-Kann" },
  B18: { name: "Defesa Caro-Kann (Clássica)", family: "Defesa Caro-Kann" },
  B20: { name: "Defesa Siciliana", family: "Defesa Siciliana" },
  B21: { name: "Siciliana (Gambito Smith-Morra / Grand Prix)", family: "Defesa Siciliana" },
  B22: { name: "Siciliana Alapin", family: "Defesa Siciliana" },
  B23: { name: "Siciliana Fechada", family: "Defesa Siciliana" },
  B27: { name: "Siciliana (Dragão Hiperacelerado)", family: "Defesa Siciliana" },
  B30: { name: "Siciliana (Rossolimo / Antiga)", family: "Defesa Siciliana" },
  B32: { name: "Siciliana Aberta (Kalashnikov / Sveshnikov)", family: "Defesa Siciliana" },
  B33: { name: "Siciliana Sveshnikov", family: "Defesa Siciliana" },
  B34: { name: "Siciliana Dragão Acelerado", family: "Defesa Siciliana" },
  B40: { name: "Siciliana (e6)", family: "Defesa Siciliana" },
  B42: { name: "Siciliana Kan", family: "Defesa Siciliana" },
  B45: { name: "Siciliana Taimanov", family: "Defesa Siciliana" },
  B50: { name: "Siciliana (d6)", family: "Defesa Siciliana" },
  B52: { name: "Siciliana Canal-Sokolsky", family: "Defesa Siciliana" },
  B70: { name: "Siciliana Dragão", family: "Defesa Siciliana" },
  B80: { name: "Siciliana Scheveningen", family: "Defesa Siciliana" },
  B90: { name: "Siciliana Najdorf", family: "Defesa Siciliana" },
  C00: { name: "Defesa Francesa", family: "Defesa Francesa" },
  C01: { name: "Defesa Francesa (Trocas)", family: "Defesa Francesa" },
  C02: { name: "Defesa Francesa (Avanço)", family: "Defesa Francesa" },
  C03: { name: "Defesa Francesa (Tarrasch)", family: "Defesa Francesa" },
  C10: { name: "Defesa Francesa (Rubinstein)", family: "Defesa Francesa" },
  C11: { name: "Defesa Francesa (Clássica)", family: "Defesa Francesa" },
  C15: { name: "Defesa Francesa (Winawer)", family: "Defesa Francesa" },
  C20: { name: "Abertura do Peão do Rei", family: "Aberturas Abertas" },
  C21: { name: "Abertura do Centro", family: "Aberturas Abertas" },
  C23: { name: "Abertura do Bispo", family: "Abertura do Bispo" },
  C25: { name: "Abertura Vienense", family: "Abertura Vienense" },
  C30: { name: "Gambito do Rei", family: "Gambito do Rei" },
  C40: { name: "Abertura do Cavalo do Rei", family: "Aberturas Abertas" },
  C41: { name: "Defesa Philidor", family: "Defesa Philidor" },
  C42: { name: "Defesa Petrov (Russa)", family: "Defesa Petrov" },
  C44: { name: "Abertura Escocesa / Ponziani", family: "Abertura Escocesa" },
  C45: { name: "Abertura Escocesa", family: "Abertura Escocesa" },
  C46: { name: "Abertura dos Três Cavalos", family: "Quatro Cavalos" },
  C47: { name: "Abertura dos Quatro Cavalos", family: "Quatro Cavalos" },
  C50: { name: "Abertura Italiana (Giuoco Piano)", family: "Abertura Italiana" },
  C51: { name: "Gambito Evans", family: "Abertura Italiana" },
  C53: { name: "Abertura Italiana (Giuoco Piano)", family: "Abertura Italiana" },
  C54: { name: "Abertura Italiana (Giuoco Pianissimo)", family: "Abertura Italiana" },
  C55: { name: "Defesa dos Dois Cavalos", family: "Abertura Italiana" },
  C60: { name: "Abertura Espanhola (Ruy Lopez)", family: "Ruy Lopez" },
  C65: { name: "Ruy Lopez (Defesa Berlim)", family: "Ruy Lopez" },
  C68: { name: "Ruy Lopez (Variante das Trocas)", family: "Ruy Lopez" },
  C70: { name: "Ruy Lopez (Defesa Morphy)", family: "Ruy Lopez" },
  C80: { name: "Ruy Lopez Aberta", family: "Ruy Lopez" },
  C84: { name: "Ruy Lopez Fechada", family: "Ruy Lopez" },
  D00: { name: "Abertura do Peão da Dama / Londres", family: "Sistema Londres / Peão da Dama" },
  D02: { name: "Sistema Londres / Peão da Dama", family: "Sistema Londres / Peão da Dama" },
  D04: { name: "Sistema Colle", family: "Sistema Colle" },
  D06: { name: "Gambito da Dama", family: "Gambito da Dama" },
  D07: { name: "Gambito da Dama (Defesa Chigorin)", family: "Gambito da Dama" },
  D10: { name: "Defesa Eslava", family: "Defesa Eslava" },
  D20: { name: "Gambito da Dama Aceito", family: "Gambito da Dama" },
  D30: { name: "Gambito da Dama Recusado", family: "Gambito da Dama" },
  D35: { name: "Gambito da Dama Recusado (Trocas)", family: "Gambito da Dama" },
  D37: { name: "Gambito da Dama Recusado (Bf4 / Cf3)", family: "Gambito da Dama" },
  D43: { name: "Defesa Semi-Eslava", family: "Defesa Eslava" },
  D70: { name: "Defesa Grünfeld", family: "Defesa Grünfeld" },
  D80: { name: "Defesa Grünfeld", family: "Defesa Grünfeld" },
  E00: { name: "Abertura Catalã / Índia", family: "Abertura Catalã" },
  E01: { name: "Abertura Catalã", family: "Abertura Catalã" },
  E10: { name: "Defesa Índia da Dama / Blumenfeld", family: "Defesas Índias" },
  E12: { name: "Defesa Índia da Dama", family: "Defesas Índias" },
  E20: { name: "Defesa Nimzo-Índia", family: "Defesa Nimzo-Índia" },
  E60: { name: "Defesa Índia do Rei", family: "Defesa Índia do Rei" },
  E70: { name: "Defesa Índia do Rei", family: "Defesa Índia do Rei" },
  E80: { name: "Defesa Índia do Rei (Sämisch)", family: "Defesa Índia do Rei" },
  E90: { name: "Defesa Índia do Rei (Clássica)", family: "Defesa Índia do Rei" },
};

function ecoRangeFallback(eco: string): EcoInfo {
  const clean = eco.toUpperCase().trim();
  const letter = clean[0];
  const num = Number.parseInt(clean.slice(1), 10);

  if (!letter || Number.isNaN(num)) {
    return { name: "Abertura Desconhecida", family: "Outras" };
  }

  if (letter === "A") {
    if (num <= 3) return { name: "Abertura de Flanco / Bird", family: "Aberturas de Flanco" };
    if (num <= 9) return { name: "Abertura Réti", family: "Abertura Réti" };
    if (num <= 39) return { name: "Abertura Inglesa", family: "Abertura Inglesa" };
    if (num >= 43 && num <= 44) return { name: "Defesa Benoni Antiga", family: "Defesa Benoni" };
    if (num >= 56 && num <= 79) return { name: "Defesa Benoni / Benko", family: "Defesa Benoni" };
    if (num >= 80) return { name: "Defesa Holandesa", family: "Defesa Holandesa" };
    return { name: "Peão da Dama / Índia", family: "Peão da Dama" };
  }

  if (letter === "B") {
    if (num === 1) return { name: "Defesa Escandinava", family: "Defesa Escandinava" };
    if (num >= 2 && num <= 5) return { name: "Defesa Alekhine", family: "Defesa Alekhine" };
    if (num === 6) return { name: "Defesa Moderna", family: "Defesa Moderna" };
    if (num >= 7 && num <= 9) return { name: "Defesa Pirc", family: "Defesa Pirc" };
    if (num >= 10 && num <= 19) return { name: "Defesa Caro-Kann", family: "Defesa Caro-Kann" };
    if (num >= 20) return { name: "Defesa Siciliana", family: "Defesa Siciliana" };
    return { name: "Defesa Semiaberta", family: "Semiabertas" };
  }

  if (letter === "C") {
    if (num <= 19) return { name: "Defesa Francesa", family: "Defesa Francesa" };
    if (num >= 20 && num <= 29) return { name: "Abertura do Peão do Rei", family: "Aberturas Abertas" };
    if (num >= 30 && num <= 39) return { name: "Gambito do Rei", family: "Gambito do Rei" };
    if (num === 41) return { name: "Defesa Philidor", family: "Defesa Philidor" };
    if (num === 42 || num === 43) return { name: "Defesa Petrov", family: "Defesa Petrov" };
    if (num >= 44 && num <= 45) return { name: "Abertura Escocesa", family: "Abertura Escocesa" };
    if (num >= 46 && num <= 49) return { name: "Quatro Cavalos", family: "Quatro Cavalos" };
    if (num >= 50 && num <= 59) return { name: "Abertura Italiana", family: "Abertura Italiana" };
    return { name: "Ruy Lopez (Espanhola)", family: "Ruy Lopez" };
  }

  if (letter === "D") {
    if (num <= 5) return { name: "Peão da Dama / Londres", family: "Sistema Londres / Peão da Dama" };
    if (num >= 10 && num <= 19) return { name: "Defesa Eslava", family: "Defesa Eslava" };
    if (num >= 43 && num <= 49) return { name: "Defesa Semi-Eslava", family: "Defesa Eslava" };
    if (num >= 70) return { name: "Defesa Grünfeld", family: "Defesa Grünfeld" };
    return { name: "Gambito da Dama", family: "Gambito da Dama" };
  }

  if (letter === "E") {
    if (num <= 9) return { name: "Abertura Catalã", family: "Abertura Catalã" };
    if (num <= 19) return { name: "Defesa Índia da Dama", family: "Defesas Índias" };
    if (num <= 59) return { name: "Defesa Nimzo-Índia", family: "Defesa Nimzo-Índia" };
    return { name: "Defesa Índia do Rei", family: "Defesa Índia do Rei" };
  }

  return { name: `Abertura ${clean}`, family: "Outras" };
}

/**
 * Extracts a clean opening name from a Chess.com ECOUrl such as:
 * https://www.chess.com/openings/Sicilian-Defense-Open-Najdorf-Variation
 */
export function parseOpeningNameFromEcoUrl(ecoUrl?: string): string | null {
  if (!ecoUrl) return null;
  try {
    const idx = ecoUrl.indexOf("/openings/");
    if (idx === -1) return null;
    const slug = ecoUrl.slice(idx + "/openings/".length).split("?")[0];
    if (!slug) return null;
    // Remove trailing move sequences like "...3.d4-cxd4-4.Nxd4"
    const cleanedSlug = slug.replace(/-\d+\..*$/, "");
    const readable = decodeURIComponent(cleanedSlug)
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return readable.length >= 3 ? readable : null;
  } catch {
    return null;
  }
}

export function resolveOpeningInfo(eco: string, ecoUrl?: string): EcoInfo {
  const normalizedEco = (eco || "A00").toUpperCase().trim();
  const base = ECO_EXACT_MAP[normalizedEco] ?? ecoRangeFallback(normalizedEco);
  const urlName = parseOpeningNameFromEcoUrl(ecoUrl);

  if (urlName) {
    // Keep family consistently classified (also detect Benoni/Sicilian/London/etc. in URL slug)
    const lower = urlName.toLowerCase();
    let family = base.family;
    if (lower.includes("benoni") || lower.includes("benko")) family = "Defesa Benoni";
    else if (lower.includes("sicilian")) family = "Defesa Siciliana";
    else if (lower.includes("caro kann")) family = "Defesa Caro-Kann";
    else if (lower.includes("french")) family = "Defesa Francesa";
    else if (lower.includes("london")) family = "Sistema Londres / Peão da Dama";
    else if (lower.includes("italian") || lower.includes("giuoco") || lower.includes("two knights")) {
      family = "Abertura Italiana";
    } else if (lower.includes("ruy lopez") || lower.includes("spanish")) family = "Ruy Lopez";
    else if (lower.includes("queen's gambit") || lower.includes("queens gambit")) {
      family = "Gambito da Dama";
    } else if (lower.includes("king's indian") || lower.includes("kings indian")) {
      family = "Defesa Índia do Rei";
    } else if (lower.includes("scandinavian")) family = "Defesa Escandinava";
    else if (lower.includes("slav")) family = "Defesa Eslava";
    else if (lower.includes("english")) family = "Abertura Inglesa";
    else if (lower.includes("scotch")) family = "Abertura Escocesa";
    else if (lower.includes("vienna")) family = "Abertura Vienense";
    else if (lower.includes("pirc")) family = "Defesa Pirc";
    else if (lower.includes("alekhine")) family = "Defesa Alekhine";
    else if (lower.includes("catalan")) family = "Abertura Catalã";
    else if (lower.includes("nimzo")) family = "Defesa Nimzo-Índia";
    else if (lower.includes("grunfeld")) family = "Defesa Grünfeld";
    else if (lower.includes("dutch")) family = "Defesa Holandesa";
    else if (lower.includes("philidor")) family = "Defesa Philidor";
    else if (lower.includes("petrov")) family = "Defesa Petrov";

    // Truncate excessively long sub-variation names cleanly
    const shortName = urlName.length > 52 ? `${urlName.slice(0, 49)}...` : urlName;
    return { name: shortName, family };
  }

  return base;
}
