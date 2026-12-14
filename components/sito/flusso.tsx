"use client";

import { useEffect, useRef } from "react";

type Richiesta = { x: number; y: number };
type Postazione = { richiesta: Richiesta; inizio: number; fine: number } | null;

const DURATA_MEDIA = 1.8; // secondi sullo schermo per gestire una richiesta
const VELOCITA = 150; // pixel al secondo per chi è in arrivo
const PASSO = 13;
const RIGHE = 9;

/** Piccola simulazione della coda, disegnata su canvas. */
class Simulazione {
  private tempo = 0;
  private prossimoArrivo = 0;
  private inArrivo: Richiesta[] = [];
  private coda: Richiesta[] = [];
  private uscite: Richiesta[] = [];
  private postazioni: Postazione[] = [];

  constructor(
    private larghezza: number,
    private altezza: number,
    private persone: number,
    private utilizzo: number,
  ) {
    this.imposta(persone, utilizzo);
  }

  ridimensiona(larghezza: number, altezza: number) {
    this.larghezza = larghezza;
    this.altezza = altezza;
  }

  imposta(persone: number, utilizzo: number) {
    this.persone = persone;
    this.utilizzo = utilizzo;
    // Chi esce lascia il suo lavoro in testa alla coda.
    for (const p of this.postazioni.splice(persone)) {
      if (p) this.coda.unshift(p.richiesta);
    }
    while (this.postazioni.length < persone) this.postazioni.push(null);
  }

  private casuale(media: number) {
    return -Math.log(1 - Math.random()) * media;
  }

  private get fineCoda() {
    return this.larghezza * 0.62;
  }

  private rigaY(riga: number) {
    return this.altezza / 2 + (riga - (RIGHE - 1) / 2) * PASSO;
  }

  private centroPostazione(i: number) {
    const passo = Math.min(38, (this.altezza - 24) / this.persone);
    return {
      x: this.larghezza * 0.78,
      y: this.altezza / 2 + (i - (this.persone - 1) / 2) * passo,
    };
  }

  avanza(dt: number) {
    this.tempo += dt;

    while (this.tempo >= this.prossimoArrivo) {
      const corsia = Math.floor(Math.random() * RIGHE);
      this.inArrivo.push({ x: -10, y: this.rigaY(corsia) });
      // Appena sopra il 100% la coda crescerebbe troppo piano per accorgersene:
      // il disegno accentua il sovraccarico, i numeri accanto restano esatti.
      const ritmo =
        this.utilizzo < 1 ? this.utilizzo : Math.max(this.utilizzo, 1.6);
      const arriviAlSecondo = (ritmo * this.persone) / DURATA_MEDIA;
      this.prossimoArrivo += this.casuale(1 / arriviAlSecondo);
    }

    // Chi arriva scorre fino in fondo alla coda; se è piena esce di scena.
    const colonne = Math.ceil((this.coda.length + 1) / RIGHE);
    const fondo = this.fineCoda - colonne * PASSO;
    this.inArrivo = this.inArrivo.filter((r) => {
      r.x += dt * VELOCITA;
      if (r.x < fondo) return true;
      if (fondo > 0) this.coda.push(r);
      return false;
    });

    this.postazioni.forEach((p, i) => {
      if (p && this.tempo >= p.fine) {
        this.uscite.push(p.richiesta);
        this.postazioni[i] = null;
      }
      if (!this.postazioni[i]) {
        const richiesta = this.coda.shift();
        if (richiesta) {
          const fine = this.tempo + 0.35 + this.casuale(DURATA_MEDIA - 0.35);
          this.postazioni[i] = { richiesta, inizio: this.tempo, fine };
        }
      }
    });

    const verso = (r: Richiesta, x: number, y: number, velocita: number) => {
      const k = Math.min(1, dt * velocita);
      r.x += (x - r.x) * k;
      r.y += (y - r.y) * k;
    };
    this.coda.forEach((r, i) => {
      verso(
        r,
        this.fineCoda - Math.floor(i / RIGHE) * PASSO,
        this.rigaY(i % RIGHE),
        5,
      );
    });
    this.postazioni.forEach((p, i) => {
      if (p) {
        const { x, y } = this.centroPostazione(i);
        verso(p.richiesta, x, y, 9);
      }
    });
    for (const r of this.uscite) r.x += dt * 260;
    this.uscite = this.uscite.filter((r) => r.x < this.larghezza + 10);
  }

  disegna(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, this.larghezza, this.altezza);
    ctx.fillStyle = "#fff";
    for (const r of [...this.inArrivo, ...this.coda, ...this.uscite]) {
      ctx.fillRect(r.x - 4, r.y - 4, 8, 8);
    }
    this.postazioni.forEach((p, i) => {
      const { x, y } = this.centroPostazione(i);
      const raggio = Math.min(14, (this.altezza - 24) / this.persone / 2 - 2);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "rgb(255 255 255 / 0.35)";
      ctx.beginPath();
      ctx.arc(x, y, raggio, 0, Math.PI * 2);
      ctx.stroke();
      if (!p) return;
      const quota = (this.tempo - p.inizio) / (p.fine - p.inizio);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, raggio, -Math.PI / 2, -Math.PI / 2 + quota * Math.PI * 2);
      ctx.stroke();
      ctx.fillRect(p.richiesta.x - 4, p.richiesta.y - 4, 8, 8);
    });
  }
}

/** Richieste che arrivano, aspettano e vengono gestite dal team. */
export function Flusso({
  persone,
  utilizzo,
}: {
  persone: number;
  utilizzo: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Simulazione>(null);
  const inizialeRef = useRef({ persone, utilizzo });
  const disegnaFermoRef = useRef<() => void>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const fermo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { persone, utilizzo } = inizialeRef.current;
    const sim = new Simulazione(
      canvas.clientWidth,
      canvas.clientHeight,
      persone,
      utilizzo,
    );
    simRef.current = sim;

    const precalcola = (secondi: number) => {
      for (let t = 0; t < secondi; t += 1 / 30) sim.avanza(1 / 30);
    };
    const disegnaFermo = () => {
      precalcola(40);
      sim.disegna(ctx);
    };
    if (fermo) disegnaFermoRef.current = disegnaFermo;
    else precalcola(12);

    const misura = new ResizeObserver(() => {
      const scala = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * scala;
      canvas.height = canvas.clientHeight * scala;
      ctx.setTransform(scala, 0, 0, scala, 0, 0);
      sim.ridimensiona(canvas.clientWidth, canvas.clientHeight);
      if (fermo) disegnaFermo();
    });
    misura.observe(canvas);

    let frame = 0;
    let precedente = 0;
    const ciclo = (adesso: number) => {
      sim.avanza(Math.min(0.05, (adesso - precedente) / 1000));
      sim.disegna(ctx);
      precedente = adesso;
      frame = requestAnimationFrame(ciclo);
    };
    // Si anima solo quando è visibile.
    const vista = new IntersectionObserver(([voce]) => {
      cancelAnimationFrame(frame);
      if (voce.isIntersecting && !fermo) {
        precedente = performance.now();
        frame = requestAnimationFrame(ciclo);
      }
    });
    vista.observe(canvas);

    return () => {
      cancelAnimationFrame(frame);
      misura.disconnect();
      vista.disconnect();
    };
  }, []);

  useEffect(() => {
    simRef.current?.imposta(persone, utilizzo);
    disegnaFermoRef.current?.();
  }, [persone, utilizzo]);

  // Le etichette seguono le posizioni usate dalla simulazione (62% e 78%).
  return (
    <div aria-hidden className="relative text-xs text-neutral-400 sm:text-sm">
      <span className="absolute left-0">In arrivo</span>
      <span className="absolute right-[38%]">In attesa</span>
      <span className="absolute left-[78%] -translate-x-1/2">Il team</span>
      <canvas ref={canvasRef} className="h-64 w-full sm:h-72" />
    </div>
  );
}
