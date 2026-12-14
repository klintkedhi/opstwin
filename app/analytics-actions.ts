"use server";

import { traccia } from "@/lib/analytics";
import { MAX_SCENARI, MIN_SCENARI } from "@/lib/report/schema";

/** Eventi che accadono nel browser: stampa del report e confronto visto. */
export async function registraEsportazione() {
  traccia("report_exported");
}

export async function registraConfronto(numeroScenari: number) {
  if (
    Number.isInteger(numeroScenari) &&
    numeroScenari >= MIN_SCENARI &&
    numeroScenari <= MAX_SCENARI
  ) {
    traccia("scenario_compared", { numero_scenari: numeroScenari });
  }
}
