/** Disegni al tratto dei servizi. Decorativi: il testo accanto dice tutto. */
function Disegno({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 320 160"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden
      className="w-full max-w-sm"
    >
      {children}
    </svg>
  );
}

export function DisegnoMappa() {
  return (
    <Disegno>
      <path d="M62 80h46M152 80h30l26-42h34M182 80l26 42h34" />
      <rect x="18" y="62" width="44" height="36" />
      <rect x="108" y="62" width="44" height="36" fill="currentColor" />
      <rect x="242" y="20" width="44" height="36" />
      <rect x="242" y="104" width="44" height="36" />
      <path d="M264 104V56" strokeDasharray="4 5" />
    </Disegno>
  );
}

export function DisegnoProcesso() {
  return (
    <Disegno>
      <g strokeDasharray="4 5">
        <path d="M40 52h240" />
        <circle cx="70" cy="52" r="15" />
        <circle cx="160" cy="52" r="15" />
        <circle cx="250" cy="52" r="15" />
      </g>
      <path d="M40 116h240" />
      <g fill="currentColor">
        <circle cx="70" cy="116" r="15" />
        <circle cx="160" cy="116" r="15" />
        <circle cx="250" cy="116" r="15" />
      </g>
      <path d="M70 67v34M160 67v34M250 67v34" strokeWidth="1" />
    </Disegno>
  );
}

export function DisegnoInformazioni() {
  return (
    <Disegno>
      {[28, 62, 96, 130].map((y, i) => (
        <g key={y}>
          <path d={`M30 ${y}h90`} />
          <path d={`M120 ${y}C165 ${y} 165 80 200 80`} />
          <rect
            x="22"
            y={y - 4}
            width="8"
            height="8"
            fill={i === 2 ? "none" : "currentColor"}
          />
        </g>
      ))}
      <rect x="200" y="56" width="48" height="48" fill="currentColor" />
      <path d="M248 80h48" />
    </Disegno>
  );
}

export function DisegnoPersone() {
  return (
    <Disegno>
      {[0.55, 0.9, 0.4, 0.7, 0.25].map((carico, i) => {
        const x = 34 + i * 56;
        return (
          <g key={x}>
            <circle cx={x + 14} cy="24" r="9" />
            <rect x={x} y="44" width="28" height="96" />
            <rect
              x={x}
              y={140 - 96 * carico}
              width="28"
              height={96 * carico}
              fill="currentColor"
            />
          </g>
        );
      })}
    </Disegno>
  );
}
