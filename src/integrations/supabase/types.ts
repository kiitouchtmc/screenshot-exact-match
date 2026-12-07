export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      avisos: {
        Row: {
          cliente_id: string
          created_at: string
          id: string
          local_id: string
          texto: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          created_at?: string
          id?: string
          local_id: string
          texto: string
          tipo?: string
        }
        Update: {
          cliente_id?: string
          created_at?: string
          id?: string
          local_id?: string
          texto?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "avisos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avisos_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "locales"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          created_at: string
          disciplina_o_nota: string
          estado_plan: string
          fecha_inicio: string
          fecha_inicio_ciclo_sellos: string | null
          fecha_nacimiento: string | null
          fecha_vencimiento_plan: string | null
          id: string
          local_id: string
          meta_personal: string
          nombre: string
          racha_semanal: number
          recompensas_canjeadas: number
          reto_3_semanas_progreso: number
          sellos_actuales: number
          telefono: string
          ultima_asistencia: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          disciplina_o_nota?: string
          estado_plan?: string
          fecha_inicio?: string
          fecha_inicio_ciclo_sellos?: string | null
          fecha_nacimiento?: string | null
          fecha_vencimiento_plan?: string | null
          id?: string
          local_id: string
          meta_personal?: string
          nombre: string
          racha_semanal?: number
          recompensas_canjeadas?: number
          reto_3_semanas_progreso?: number
          sellos_actuales?: number
          telefono?: string
          ultima_asistencia?: string | null
        }
        Update: {
          created_at?: string
          disciplina_o_nota?: string
          estado_plan?: string
          fecha_inicio?: string
          fecha_inicio_ciclo_sellos?: string | null
          fecha_nacimiento?: string | null
          fecha_vencimiento_plan?: string | null
          id?: string
          local_id?: string
          meta_personal?: string
          nombre?: string
          racha_semanal?: number
          recompensas_canjeadas?: number
          reto_3_semanas_progreso?: number
          sellos_actuales?: number
          telefono?: string
          ultima_asistencia?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_local_id_fkey"
            columns: ["local_id"]
            isOneToOne: false
            referencedRelation: "locales"
            referencedColumns: ["id"]
          },
        ]
      }
      locales: {
        Row: {
          color_primario: string | null
          created_at: string
          dias_expiracion_ciclo: number | null
          id: string
          logo_url: string | null
          mensaje_lunes: string
          meta_sellos: number
          nombre: string
          pin_bloqueado_hasta: string | null
          pin_dueno: string
          pin_intentos: number
          requiere_mensualidad: boolean
          rubro: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          color_primario?: string | null
          created_at?: string
          dias_expiracion_ciclo?: number | null
          id?: string
          logo_url?: string | null
          mensaje_lunes?: string
          meta_sellos?: number
          nombre: string
          pin_bloqueado_hasta?: string | null
          pin_dueno: string
          pin_intentos?: number
          requiere_mensualidad?: boolean
          rubro?: string
          slug: string
        }
        Update: {
          color_primario?: string | null
          created_at?: string
          dias_expiracion_ciclo?: number | null
          id?: string
          logo_url?: string | null
          mensaje_lunes?: string
          meta_sellos?: number
          nombre?: string
          pin_bloqueado_hasta?: string | null
          pin_dueno?: string
          pin_intentos?: number
          requiere_mensualidad?: boolean
          rubro?: string
          slug?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
