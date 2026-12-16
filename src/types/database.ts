// Dihasilkan otomatis oleh npm run db:types. Jangan diedit manual.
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
      academic_periods: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          name: string
          starts_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          name: string
          starts_on: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          name?: string
          starts_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      accounts: {
        Row: {
          created_at: string
          currency: string
          id: string
          initial_balance: number
          is_archived: boolean
          name: string
          type: Database["public"]["Enums"]["account_type"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          initial_balance?: number
          is_archived?: boolean
          name: string
          type?: Database["public"]["Enums"]["account_type"]
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          initial_balance?: number
          is_archived?: boolean
          name?: string
          type?: Database["public"]["Enums"]["account_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_insights: {
        Row: {
          body: string
          created_at: string
          data: NonNullable<Json>
          id: string
          kind: string
          status: Database["public"]["Enums"]["ai_insight_status"]
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind: string
          status?: Database["public"]["Enums"]["ai_insight_status"]
          title: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          body?: string
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          kind?: string
          status?: Database["public"]["Enums"]["ai_insight_status"]
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: Database["public"]["Enums"]["ai_message_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: Database["public"]["Enums"]["ai_message_role"]
          user_id?: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: Database["public"]["Enums"]["ai_message_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_fk"
            columns: ["conversation_id", "user_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      budgets: {
        Row: {
          academic_period_id: string | null
          amount: number
          category_id: string | null
          created_at: string
          ends_on: string | null
          id: string
          is_active: boolean
          period: Database["public"]["Enums"]["budget_period"]
          starts_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          academic_period_id?: string | null
          amount: number
          category_id?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          is_active?: boolean
          period?: Database["public"]["Enums"]["budget_period"]
          starts_on: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          academic_period_id?: string | null
          amount?: number
          category_id?: string | null
          created_at?: string
          ends_on?: string | null
          id?: string
          is_active?: boolean
          period?: Database["public"]["Enums"]["budget_period"]
          starts_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_academic_period_fk"
            columns: ["academic_period_id", "user_id"]
            isOneToOne: false
            referencedRelation: "academic_periods"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          is_archived: boolean
          is_system: boolean | null
          kind: Database["public"]["Enums"]["category_kind"]
          name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_archived?: boolean
          is_system?: never
          kind: Database["public"]["Enums"]["category_kind"]
          name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_archived?: boolean
          is_system?: never
          kind?: Database["public"]["Enums"]["category_kind"]
          name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      financial_snapshots: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          snapshot_month: string
          total_balance: number
          total_expense: number
          total_income: number
          total_savings: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          snapshot_month: string
          total_balance: number
          total_expense?: number
          total_income?: number
          total_savings?: number
          updated_at?: string
          user_id?: string
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          snapshot_month?: string
          total_balance?: number
          total_expense?: number
          total_income?: number
          total_savings?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      goal_contributions: {
        Row: {
          amount: number
          contributed_on: string
          created_at: string
          goal_id: string
          id: string
          note: string | null
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          contributed_on: string
          created_at?: string
          goal_id: string
          id?: string
          note?: string | null
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          amount?: number
          contributed_on?: string
          created_at?: string
          goal_id?: string
          id?: string
          note?: string | null
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goal_contributions_goal_fk"
            columns: ["goal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "saving_goals"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "goal_contributions_transaction_fk"
            columns: ["transaction_id", "user_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          currency: string
          display_name: string | null
          id: string
          life_stage: Database["public"]["Enums"]["life_stage"]
          onboarded_at: string | null
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          display_name?: string | null
          id: string
          life_stage?: Database["public"]["Enums"]["life_stage"]
          onboarded_at?: string | null
          timezone?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          display_name?: string | null
          id?: string
          life_stage?: Database["public"]["Enums"]["life_stage"]
          onboarded_at?: string | null
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      recurring_incomes: {
        Row: {
          account_id: string
          active_days: number[]
          amount: number
          category_id: string | null
          created_at: string
          day_of_month: number | null
          frequency: string
          id: string
          is_active: boolean
          last_generated_on: string | null
          note: string | null
          saving_goal_id: string | null
          title: string
          updated_at: string
          use_last_day_of_month: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          active_days?: number[]
          amount: number
          category_id?: string | null
          created_at?: string
          day_of_month?: number | null
          frequency: string
          id?: string
          is_active?: boolean
          last_generated_on?: string | null
          note?: string | null
          saving_goal_id?: string | null
          title: string
          updated_at?: string
          use_last_day_of_month?: boolean
          user_id?: string
        }
        Update: {
          account_id?: string
          active_days?: number[]
          amount?: number
          category_id?: string | null
          created_at?: string
          day_of_month?: number | null
          frequency?: string
          id?: string
          is_active?: boolean
          last_generated_on?: string | null
          note?: string | null
          saving_goal_id?: string | null
          title?: string
          updated_at?: string
          use_last_day_of_month?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_incomes_account_fk"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id", "user_id"]
          },
          {
            foreignKeyName: "recurring_incomes_account_fk"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "recurring_incomes_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_incomes_goal_fk"
            columns: ["saving_goal_id", "user_id"]
            isOneToOne: false
            referencedRelation: "saving_goals"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      saving_goals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          name: string
          note: string | null
          status: Database["public"]["Enums"]["goal_status"]
          target_amount: number
          target_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          name: string
          note?: string | null
          status?: Database["public"]["Enums"]["goal_status"]
          target_amount: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          name?: string
          note?: string | null
          status?: Database["public"]["Enums"]["goal_status"]
          target_amount?: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          client_request_id: string | null
          created_at: string
          id: string
          note: string | null
          occurred_on: string
          recurring_income_id: string | null
          transfer_account_id: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string
          user_id: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          client_request_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_on: string
          recurring_income_id?: string | null
          transfer_account_id?: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id?: string
          wa_message_id?: string | null
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          client_request_id?: string | null
          created_at?: string
          id?: string
          note?: string | null
          occurred_on?: string
          recurring_income_id?: string | null
          transfer_account_id?: string | null
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string
          user_id?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_fk"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id", "user_id"]
          },
          {
            foreignKeyName: "transactions_account_fk"
            columns: ["account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_recurring_income_fk"
            columns: ["recurring_income_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recurring_incomes"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "transactions_transfer_account_fk"
            columns: ["transfer_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "account_balances"
            referencedColumns: ["account_id", "user_id"]
          },
          {
            foreignKeyName: "transactions_transfer_account_fk"
            columns: ["transfer_account_id", "user_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      whatsapp_link_codes: {
        Row: {
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_links: {
        Row: {
          created_at: string
          last_seen_at: string
          phone_e164: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_seen_at?: string
          phone_e164: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen_at?: string
          phone_e164?: string
          user_id?: string
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          body: string | null
          created_at: string
          direction: string
          id: string
          phone_e164: string
          user_id: string | null
          wa_message_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          direction: string
          id?: string
          phone_e164: string
          user_id?: string | null
          wa_message_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          direction?: string
          id?: string
          phone_e164?: string
          user_id?: string | null
          wa_message_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      account_balances: {
        Row: {
          account_id: string | null
          created_at: string | null
          currency: string | null
          current_balance: number | null
          initial_balance: number | null
          is_archived: boolean | null
          name: string | null
          type: Database["public"]["Enums"]["account_type"] | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string | null
          currency?: string | null
          current_balance?: never
          initial_balance?: number | null
          is_archived?: boolean | null
          name?: string | null
          type?: Database["public"]["Enums"]["account_type"] | null
          user_id?: string | null
        }
        Update: {
          account_id?: string | null
          created_at?: string | null
          currency?: string | null
          current_balance?: never
          initial_balance?: number | null
          is_archived?: boolean | null
          name?: string | null
          type?: Database["public"]["Enums"]["account_type"] | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_goal_contribution: {
        Args: {
          p_amount: number
          p_contributed_on?: string
          p_goal_id: string
          p_note?: string
        }
        Returns: {
          current_amount: number
          goal_id: string
          status: string
          target_amount: number
        }[]
      }
      category_usable: {
        Args: {
          p_category_id: string
          p_kind: Database["public"]["Enums"]["category_kind"]
          p_user_id: string
        }
        Returns: boolean
      }
      cleanup_whatsapp_data: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_transaction_totals: {
        Args: Record<PropertyKey, never>
        Returns: {
          total_expense: number
          total_income: number
        }[]
      }
      is_valid_timezone: { Args: { tz: string }; Returns: boolean }
      process_all_due_recurring_incomes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      process_due_recurring_incomes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      skip_recurring_income_today: { Args: { p_id: string }; Returns: boolean }
    }
    Enums: {
      account_type:
        | "cash"
        | "bank"
        | "e_wallet"
        | "savings"
        | "investment"
        | "credit_card"
        | "other"
      ai_insight_status: "unread" | "read" | "dismissed"
      ai_message_role: "user" | "assistant" | "system"
      budget_period: "weekly" | "monthly" | "yearly"
      category_kind: "income" | "expense"
      goal_status: "active" | "completed" | "paused" | "cancelled"
      life_stage: "high_school" | "university" | "working" | "other"
      transaction_type: "income" | "expense" | "transfer"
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
    Enums: {
      account_type: [
        "cash",
        "bank",
        "e_wallet",
        "savings",
        "investment",
        "credit_card",
        "other",
      ],
      ai_insight_status: ["unread", "read", "dismissed"],
      ai_message_role: ["user", "assistant", "system"],
      budget_period: ["weekly", "monthly", "yearly"],
      category_kind: ["income", "expense"],
      goal_status: ["active", "completed", "paused", "cancelled"],
      life_stage: ["high_school", "university", "working", "other"],
      transaction_type: ["income", "expense", "transfer"],
    },
  },
} as const
