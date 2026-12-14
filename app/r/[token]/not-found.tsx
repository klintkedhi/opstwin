import { PaginaCentrata } from "@/components/pagina-centrata";

export default function ReportNonDisponibile() {
  return (
    <PaginaCentrata
      titolo="Report non disponibile"
      descrizione="Il link non è corretto oppure è stato revocato da chi lo ha condiviso."
    >
      <p className="text-sm text-muted-foreground">
        Chiedi un nuovo link a chi te lo ha inviato.
      </p>
    </PaginaCentrata>
  );
}
