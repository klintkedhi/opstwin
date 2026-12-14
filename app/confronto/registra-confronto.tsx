"use client";

import { useEffect } from "react";

import { registraConfronto } from "@/app/analytics-actions";

/** Segnala il confronto quando compare, una volta per ogni scelta di scenari. */
export function RegistraConfronto({ numeroScenari }: { numeroScenari: number }) {
  useEffect(() => {
    registraConfronto(numeroScenari).catch(() => {});
  }, [numeroScenari]);
  return null;
}
