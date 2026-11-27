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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      events: {
        Row: {
          capacity: number | null
          city: string | null
          created_at: string
          door_key: string
          event_date: string | null
          guest_form_closes_at: string | null
          id: string
          luma_event_id: string | null
          luma_url: string | null
          name: string
          onboarding_session_id: string | null
          organiser_id: string | null
          status: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          capacity?: number | null
          city?: string | null
          created_at?: string
          door_key?: string
          event_date?: string | null
          guest_form_closes_at?: string | null
          id?: string
          luma_event_id?: string | null
          luma_url?: string | null
          name: string
          onboarding_session_id?: string | null
          organiser_id?: string | null
          status?: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          capacity?: number | null
          city?: string | null
          created_at?: string
          door_key?: string
          event_date?: string | null
          guest_form_closes_at?: string | null
          id?: string
          luma_event_id?: string | null
          luma_url?: string | null
          name?: string
          onboarding_session_id?: string | null
          organiser_id?: string | null
          status?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_onboarding_session_id_fkey"
            columns: ["onboarding_session_id"]
            isOneToOne: false
            referencedRelation: "onboarding_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      guests: {
        Row: {
          approval_status: string | null
          checked_in: boolean
          checked_in_at: string | null
          checkin_token: string
          created_at: string
          email: string
          event_id: string
          flag_reason: string | null
          flagged: boolean
          form_filled: boolean
          id: string
          invite_code: string
          linkedin_url: string | null
          luma_answers: Json
          name: string
          phone: string | null
          profile_id: string | null
          registered_at: string | null
          source: string
          updated_at: string
        }
        Insert: {
          approval_status?: string | null
          checked_in?: boolean
          checked_in_at?: string | null
          checkin_token?: string
          created_at?: string
          email: string
          event_id: string
          flag_reason?: string | null
          flagged?: boolean
          form_filled?: boolean
          id?: string
          invite_code: string
          linkedin_url?: string | null
          luma_answers?: Json
          name: string
          phone?: string | null
          profile_id?: string | null
          registered_at?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          approval_status?: string | null
          checked_in?: boolean
          checked_in_at?: string | null
          checkin_token?: string
          created_at?: string
          email?: string
          event_id?: string
          flag_reason?: string | null
          flagged?: boolean
          form_filled?: boolean
          id?: string
          invite_code?: string
          linkedin_url?: string | null
          luma_answers?: Json
          name?: string
          phone?: string | null
          profile_id?: string | null
          registered_at?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guests_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          both_said_yes: boolean | null
          created_at: string
          event_id: string
          guest_id: string
          guest_said_yes: boolean
          id: string
          matched_guest_id: string
          matched_said_yes: boolean
          meeting_spot: string | null
          meeting_time: string | null
          opener: string | null
          organiser_approved: boolean
          reason: string | null
          updated_at: string
        }
        Insert: {
          both_said_yes?: boolean | null
          created_at?: string
          event_id: string
          guest_id: string
          guest_said_yes?: boolean
          id?: string
          matched_guest_id: string
          matched_said_yes?: boolean
          meeting_spot?: string | null
          meeting_time?: string | null
          opener?: string | null
          organiser_approved?: boolean
          reason?: string | null
          updated_at?: string
        }
        Update: {
          both_said_yes?: boolean | null
          created_at?: string
          event_id?: string
          guest_id?: string
          guest_said_yes?: boolean
          id?: string
          matched_guest_id?: string
          matched_said_yes?: boolean
          meeting_spot?: string | null
          meeting_time?: string | null
          opener?: string | null
          organiser_approved?: boolean
          reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "matches_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_guest_in_event"
            columns: ["event_id", "guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["event_id", "id"]
          },
          {
            foreignKeyName: "matches_matched_guest_id_fkey"
            columns: ["matched_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_matched_guest_in_event"
            columns: ["event_id", "matched_guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["event_id", "id"]
          },
        ]
      }
      onboarding_sessions: {
        Row: {
          asked: Json
          created_at: string
          done: boolean
          facts: Json
          id: string
          question_count: number
          updated_at: string
        }
        Insert: {
          asked?: Json
          created_at?: string
          done?: boolean
          facts?: Json
          id?: string
          question_count?: number
          updated_at?: string
        }
        Update: {
          asked?: Json
          created_at?: string
          done?: boolean
          facts?: Json
          id?: string
          question_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          company: string | null
          created_at: string
          email: string
          field: string | null
          field_scope: string | null
          field_sources: Json
          goal: string | null
          goals: string[]
          id: string
          intro_line: string | null
          linkedin_url: string | null
          matchmaking_opt_in: boolean | null
          name: string | null
          offers: string | null
          person_type: string | null
          role: string | null
          time_slots: string[]
          updated_at: string
          user_id: string | null
          want_types: string[]
          wants: string | null
        }
        Insert: {
          company?: string | null
          created_at?: string
          email: string
          field?: string | null
          field_scope?: string | null
          field_sources?: Json
          goal?: string | null
          goals?: string[]
          id?: string
          intro_line?: string | null
          linkedin_url?: string | null
          matchmaking_opt_in?: boolean | null
          name?: string | null
          offers?: string | null
          person_type?: string | null
          role?: string | null
          time_slots?: string[]
          updated_at?: string
          user_id?: string | null
          want_types?: string[]
          wants?: string | null
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string
          field?: string | null
          field_scope?: string | null
          field_sources?: Json
          goal?: string | null
          goals?: string[]
          id?: string
          intro_line?: string | null
          linkedin_url?: string | null
          matchmaking_opt_in?: boolean | null
          name?: string | null
          offers?: string | null
          person_type?: string | null
          role?: string | null
          time_slots?: string[]
          updated_at?: string
          user_id?: string | null
          want_types?: string[]
          wants?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ripple_can_view_profile: {
        Args: { _profile_id: string }
        Returns: boolean
      }
      ripple_owns_event: { Args: { _event_id: string }; Returns: boolean }
      ripple_owns_guest: { Args: { _guest_id: string }; Returns: boolean }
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
