import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/** Pagina con un'unica scheda al centro: login, conferma, creazione azienda. */
export function PaginaCentrata({
  titolo,
  descrizione,
  children,
}: {
  titolo: string;
  descrizione: string;
  children: React.ReactNode;
}) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-muted/40 p-4">
      <p className="text-lg font-semibold tracking-tight">OpsTwin</p>
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            <h1>{titolo}</h1>
          </CardTitle>
          <CardDescription>{descrizione}</CardDescription>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </main>
  );
}
