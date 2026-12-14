/** Ruoli proposti nel form demo. `decide`: chi può scegliere o proporre l'acquisto. */
export const RUOLI = [
  { valore: "responsabile_supporto", etichetta: "Responsabile del supporto", decide: true },
  { valore: "manager", etichetta: "Manager", decide: true },
  { valore: "coo", etichetta: "COO", decide: true },
  { valore: "ceo", etichetta: "CEO", decide: true },
  { valore: "altro", etichetta: "Altro", decide: false },
] as const;
export type Ruolo = (typeof RUOLI)[number]["valore"];

export function etichettaRuolo(valore: string): string {
  return RUOLI.find((r) => r.valore === valore)?.etichetta ?? valore;
}

const EMAIL_GRATUITE =
  /^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|gmx|proton|protonmail|pm|libero|virgilio|tiscali|alice|tin|tim|inwind|iol|blu|email|fastwebnet)\.(com|it|net|me|de|fr|es|co\.uk)$/;

/** Dominio aziendale dell'email; null per le caselle gratuite. */
export function dominioAziendale(email: string): string | null {
  const dominio = email.split("@").at(-1)?.trim().toLowerCase();
  return dominio && email.includes("@") && !EMAIL_GRATUITE.test(dominio)
    ? dominio
    : null;
}

export type DatiLead = {
  email: string;
  numeroDipendenti?: number | null;
  teamSupporto?: number | null;
  ruolo?: string | null;
};

/** Da 0 a 100. Un dato mancante vale zero punti. */
export function leadScore({
  email,
  numeroDipendenti,
  teamSupporto,
  ruolo,
}: DatiLead): number {
  const dipendenti = numeroDipendenti ?? 0;
  return (
    (dipendenti >= 20 && dipendenti <= 200 ? 30 : 0) +
    ((teamSupporto ?? 0) >= 3 ? 20 : 0) +
    (RUOLI.some((r) => r.valore === ruolo && r.decide) ? 30 : 0) +
    (dominioAziendale(email) ? 20 : 0)
  );
}
