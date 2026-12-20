// Envoi d'une requête à Discord (API du bot ou webhook) : nouvelle tentative
// en cas de limite de débit et journalisation de tout refus. Ne lève jamais :
// renvoie null si la requête n'a pas abouti.

const MAX_ATTEMPTS = 3;
const MAX_WAIT_MS = 10_000;
const TIMEOUT_MS = 10_000;

// 429 : limite de débit ; 502/503 : indisponibilité passagère. Une coupure
// réseau n'est pas retentée : le message a pu partir, on éviterait mal le
// doublon.
const RETRYABLE = [429, 502, 503];

// Délai demandé par Discord (en secondes, éventuellement décimal).
function retryDelayMs(res: Response) {
  const seconds = Number(res.headers.get("retry-after"));
  return seconds > 0 ? seconds * 1000 : 1000;
}

export async function discordFetch(url: string, init: RequestInit, label: string): Promise<Response | null> {
  try {
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return res;

      const wait = retryDelayMs(res);
      if (attempt < MAX_ATTEMPTS && RETRYABLE.includes(res.status) && wait <= MAX_WAIT_MS) {
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      // Le corps de la réponse explique le refus. L'URL n'est jamais
      // journalisée : celle d'un webhook contient son secret.
      const detail = await res.text().catch(() => "");
      console.error(`Discord a refusé l'envoi (${label}) : HTTP ${res.status} ${detail.slice(0, 300)}`);
      return null;
    }
  } catch (err) {
    console.error(`Erreur d'envoi Discord (${label}) :`, err);
    return null;
  }
}
