
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "attivita": {
                  Row: {
                    "attesa_esterna_minuti": number,"id": string,"iniziale": boolean,"nome": string,"processo_id": string,"tempo_minuti": number
                  }
                  ComputedFields: never
                  Insert: {
                    "attesa_esterna_minuti"?: number,"id"?: string,"iniziale"?: boolean,"nome": string,"processo_id": string,"tempo_minuti"?: number
                  }
                  Update: {
                    "attesa_esterna_minuti"?: number,"id"?: string,"iniziale"?: boolean,"nome"?: string,"processo_id"?: string,"tempo_minuti"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "attivita_processo_id_fkey"
      columns: ["processo_id"]
isOneToOne: false
      referencedRelation: "processi"
      referencedColumns: ["id"]
    }
                  ]
                },"clienti": {
                  Row: {
                    "created_at": string,"id": string,"nome": string,"numero_dipendenti": number | null,"organization_id": string,"settore": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"nome": string,"numero_dipendenti"?: number | null,"organization_id"?: string,"settore"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nome"?: string,"numero_dipendenti"?: number | null,"organization_id"?: string,"settore"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "clienti_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"collegamenti": {
                  Row: {
                    "a_attivita_id": string | null,"da_attivita_id": string,"id": string,"probabilita": number,"processo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "a_attivita_id"?: string | null,"da_attivita_id": string,"id"?: string,"probabilita": number,"processo_id": string
                  }
                  Update: {
                    "a_attivita_id"?: string | null,"da_attivita_id"?: string,"id"?: string,"probabilita"?: number,"processo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "collegamenti_a_attivita_id_processo_id_fkey"
      columns: ["a_attivita_id","processo_id"]
isOneToOne: false
      referencedRelation: "attivita"
      referencedColumns: ["id","processo_id"]
    },{
      foreignKeyName: "collegamenti_da_attivita_id_processo_id_fkey"
      columns: ["da_attivita_id","processo_id"]
isOneToOne: false
      referencedRelation: "attivita"
      referencedColumns: ["id","processo_id"]
    },{
      foreignKeyName: "collegamenti_processo_id_fkey"
      columns: ["processo_id"]
isOneToOne: false
      referencedRelation: "processi"
      referencedColumns: ["id"]
    }
                  ]
                },"crm_contatti": {
                  Row: {
                    "hubspot_deal_id": string | null,"in_corso_dal": string | null,"richiesto_il": string,"sincronizzato_il": string | null,"ultimo_accesso": string,"ultimo_errore": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "hubspot_deal_id"?: string | null,"in_corso_dal"?: string | null,"richiesto_il": string,"sincronizzato_il"?: string | null,"ultimo_accesso": string,"ultimo_errore"?: string | null,"user_id": string
                  }
                  Update: {
                    "hubspot_deal_id"?: string | null,"in_corso_dal"?: string | null,"richiesto_il"?: string,"sincronizzato_il"?: string | null,"ultimo_accesso"?: string,"ultimo_errore"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"id": string,"nome": string,"numero_dipendenti": number | null,"settore": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"nome": string,"numero_dipendenti"?: number | null,"settore"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nome"?: string,"numero_dipendenti"?: number | null,"settore"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"processi": {
                  Row: {
                    "cliente_id": string,"created_at": string,"fattore_produttivita": number | null,"giorni_lavorativi": (number)[],"id": string,"modello": string | null,"nome": string,"obiettivo_ore": number | null,"obiettivo_pct": number | null,"onboarding_completato_il": string | null,"ora_fine": string,"ora_inizio": string,"volume_mensile": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"created_at"?: string,"fattore_produttivita"?: number | null,"giorni_lavorativi"?: (number)[],"id"?: string,"modello"?: string | null,"nome": string,"obiettivo_ore"?: number | null,"obiettivo_pct"?: number | null,"onboarding_completato_il"?: string | null,"ora_fine"?: string,"ora_inizio"?: string,"volume_mensile"?: number
                  }
                  Update: {
                    "cliente_id"?: string,"created_at"?: string,"fattore_produttivita"?: number | null,"giorni_lavorativi"?: (number)[],"id"?: string,"modello"?: string | null,"nome"?: string,"obiettivo_ore"?: number | null,"obiettivo_pct"?: number | null,"onboarding_completato_il"?: string | null,"ora_fine"?: string,"ora_inizio"?: string,"volume_mensile"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "processi_cliente_id_fkey"
      columns: ["cliente_id"]
isOneToOne: false
      referencedRelation: "clienti"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"id": string,"nome": string,"organization_id": string,"ruolo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"nome": string,"organization_id": string,"ruolo"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"nome"?: string,"organization_id"?: string,"ruolo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "cliente_id": string,"contenuto": NonNullable<Json>,"created_at": string,"id": string,"organization_id": string,"share_token": string | null,"titolo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cliente_id": string,"contenuto": NonNullable<Json>,"created_at"?: string,"id"?: string,"organization_id"?: string,"share_token"?: string | null,"titolo": string
                  }
                  Update: {
                    "cliente_id"?: string,"contenuto"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"organization_id"?: string,"share_token"?: string | null,"titolo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_cliente_fkey"
      columns: ["cliente_id","organization_id"]
isOneToOne: false
      referencedRelation: "clienti"
      referencedColumns: ["id","organization_id"]
    },{
      foreignKeyName: "reports_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"richieste_demo": {
                  Row: {
                    "azienda": string,"created_at": string,"email": string,"esigenza": string | null,"hubspot_deal_id": string | null,"id": string,"in_corso_dal": string | null,"inviata_il": string | null,"nome": string,"numero_dipendenti": number,"privacy_accettata_il": string,"ruolo": string,"team_supporto": number,"telefono": string | null,"tentativi": number,"ultimo_errore": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "azienda": string,"created_at"?: string,"email": string,"esigenza"?: string | null,"hubspot_deal_id"?: string | null,"id"?: string,"in_corso_dal"?: string | null,"inviata_il"?: string | null,"nome": string,"numero_dipendenti": number,"privacy_accettata_il": string,"ruolo": string,"team_supporto": number,"telefono"?: string | null,"tentativi"?: number,"ultimo_errore"?: string | null
                  }
                  Update: {
                    "azienda"?: string,"created_at"?: string,"email"?: string,"esigenza"?: string | null,"hubspot_deal_id"?: string | null,"id"?: string,"in_corso_dal"?: string | null,"inviata_il"?: string | null,"nome"?: string,"numero_dipendenti"?: number,"privacy_accettata_il"?: string,"ruolo"?: string,"team_supporto"?: number,"telefono"?: string | null,"tentativi"?: number,"ultimo_errore"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"risorse": {
                  Row: {
                    "attivita_ids": (string)[],"costo_mensile": number,"id": string,"nome": string,"ore_settimanali": number,"processo_id": string,"quantita": number
                  }
                  ComputedFields: never
                  Insert: {
                    "attivita_ids"?: (string)[],"costo_mensile": number,"id"?: string,"nome": string,"ore_settimanali": number,"processo_id": string,"quantita"?: number
                  }
                  Update: {
                    "attivita_ids"?: (string)[],"costo_mensile"?: number,"id"?: string,"nome"?: string,"ore_settimanali"?: number,"processo_id"?: string,"quantita"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "risorse_processo_id_fkey"
      columns: ["processo_id"]
isOneToOne: false
      referencedRelation: "processi"
      referencedColumns: ["id"]
    }
                  ]
                },"scenario_results": {
                  Row: {
                    "calcolato_il": string,"id": string,"indicatori": NonNullable<Json>,"scenario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calcolato_il"?: string,"id"?: string,"indicatori": NonNullable<Json>,"scenario_id": string
                  }
                  Update: {
                    "calcolato_il"?: string,"id"?: string,"indicatori"?: NonNullable<Json>,"scenario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scenario_results_scenario_id_fkey"
      columns: ["scenario_id"]
isOneToOne: false
      referencedRelation: "scenarios"
      referencedColumns: ["id"]
    }
                  ]
                },"scenarios": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"modifiche": NonNullable<Json>,"nome": string,"processo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"modifiche"?: NonNullable<Json>,"nome": string,"processo_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"modifiche"?: NonNullable<Json>,"nome"?: string,"processo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "scenarios_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "scenarios_processo_id_fkey"
      columns: ["processo_id"]
isOneToOne: false
      referencedRelation: "processi"
      referencedColumns: ["id"]
    }
                  ]
                },"strumenti": {
                  Row: {
                    "costo_mensile": number,"effetti": NonNullable<Json>,"id": string,"nome": string,"processo_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "costo_mensile"?: number,"effetti"?: NonNullable<Json>,"id"?: string,"nome": string,"processo_id": string
                  }
                  Update: {
                    "costo_mensile"?: number,"effetti"?: NonNullable<Json>,"id"?: string,"nome"?: string,"processo_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "strumenti_processo_id_fkey"
      columns: ["processo_id"]
isOneToOne: false
      referencedRelation: "processi"
      referencedColumns: ["id"]
    }
                  ]
                },"subscriptions": {
                  Row: {
                    "fine_prova": string | null,"id": string,"organization_id": string,"piano": string | null,"stato": string | null,"stripe_customer_id": string | null,"stripe_subscription_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "fine_prova"?: string | null,"id"?: string,"organization_id": string,"piano"?: string | null,"stato"?: string | null,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null
                  }
                  Update: {
                    "fine_prova"?: string | null,"id"?: string,"organization_id"?: string,"piano"?: string | null,"stato"?: string | null,"stripe_customer_id"?: string | null,"stripe_subscription_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscriptions_organization_id_fkey"
      columns: ["organization_id"]
isOneToOne: true
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "crea_processo":
{ Args: { "nome": string,"volume_mensile"?: number }; Returns: string
                           },
"create_organization":
{ Args: { "nome_organizzazione": string,"nome_utente": string,"numero_dipendenti"?: number,"settore"?: string }; Returns: string
                           },
"leggi_report":
{ Args: { "token": string }; Returns: {
              "contenuto": Json,"created_at": string,"titolo": string
            }[]
                           },
"salva_onboarding":
{ Args: { "categorie"?: Json,"completa"?: boolean,"copertura"?: Json,"persone"?: Json,"strumenti"?: Json }; Returns: boolean
                           },
"salva_processo":
{ Args: { "dati": Json,"processo_id": string }; Returns: undefined
                           },
"salva_scenario":
{ Args: { "indicatori": Json,"modifiche": Json,"nome": string,"scenario_id"?: string }; Returns: string
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
