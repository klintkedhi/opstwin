function richiesta(nome: string, valore: string | undefined): string {
  if (!valore) {
    throw new Error(`Variabile d'ambiente mancante: ${nome}. Vedi .env.example.`);
  }
  return valore;
}

/**
 * Il browser non usa mai Supabase direttamente, quindi la sessione può restare
 * invisibile a JavaScript.
 */
export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
};

// Accesso diretto a process.env.NOME: Next.js sostituisce solo questa forma.
export const supabaseUrl = richiesta(
  "NEXT_PUBLIC_SUPABASE_URL",
  process.env.NEXT_PUBLIC_SUPABASE_URL,
);
export const supabaseKey = richiesta(
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
);
