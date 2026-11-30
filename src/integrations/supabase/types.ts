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
      email_outbox: {
        Row: {
          body_html: string
          body_text: string
          created_at: string
          dry_run: boolean
          error: string | null
          event_id: string
          guest_id: string
          id: string
          kind: string
          provider: string | null
          provider_message_id: string | null
          scheduled_for: string | null
          sent_at: string | null
          skip_reason: string | null
          status: string
          subject: string
          to_address: string
        }
        Insert: {
          body_html: string
          body_text: string
          created_at?: string
          dry_run?: boolean
          error?: string | null
          event_id: string
          guest_id: string
          id?: string
          kind: string
          provider?: string | null
          provider_message_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          skip_reason?: string | null
          status: string
          subject: string
          to_address: string
        }
        Update: {
          body_html?: string
          body_text?: string
          created_at?: string
          dry_run?: boolean
          error?: string | null
          event_id?: string
          guest_id?: string
          id?: string
          kind?: string
          provider?: string | null
          provider_message_id?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          skip_reason?: string | null
          status?: string
          subject?: string
          to_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "email_outbox_guest_id_fkey"
            columns: ["guest_id"]
            isOneToOne: false
            referencedRelation: "guests"
            referencedColumns: ["id"]
          },
        ]
      }
      event_venue: {
        Row: {
          confirmed_capacity: number | null
          contact_email: string | null
          contact_name: string | null
          created_at: string
          deposit_due: string | null
          enquired_at: string | null
          event_id: string
          id: string
          notes: string | null
          quoted_min_spend_usd: number | null
          status: string
          updated_at: string
          venue_id: string
        }
        Insert: {
          confirmed_capacity?: number | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deposit_due?: string | null
          enquired_at?: string | null
          event_id: string
          id?: string
          notes?: string | null
          quoted_min_spend_usd?: number | null
          status?: string
          updated_at?: string
          venue_id: string
        }
        Update: {
          confirmed_capacity?: number | null
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          deposit_due?: string | null
          enquired_at?: string | null
          event_id?: string
          id?: string
          notes?: string | null
          quoted_min_spend_usd?: number | null
          status?: string
          updated_at?: string
          venue_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_venue_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_venue_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "venues"
            referencedColumns: ["id"]
          },
        ]
      }
      event_changes: {
        Row: {
          created_at: string
          decided_at: string | null
          event_id: string
          from_phone: string
          id: string
          kind: string
          source: string
          status: string
          value: string
        }
        Insert: {
          created_at?: string
          decided_at?: string | null
          event_id: string
          from_phone: string
          id?: string
          kind: string
          source?: string
          status?: string
          value: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          event_id?: string
          from_phone?: string
          id?: string
          kind?: string
          source?: string
          status?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_changes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          capacity: number | null
          city: string | null
          created_at: string
          door_key: string
          event_date: string | null
          eventbrite_event_id: string | null
          guest_form_closes_at: string | null
          id: string
          luma_event_id: string | null
          luma_url: string | null
          name: string
          onboarding_session_id: string | null
          organiser_id: string | null
          organiser_key: string
          organiser_whatsapp: string | null
          source: string
          start_time: string | null
          status: string
          updated_at: string
          venue: string | null
          volunteer_code: string
          volunteer_contact: string | null
          volunteer_meeting_point: string | null
          volunteer_signup_open: boolean
        }
        Insert: {
          capacity?: number | null
          city?: string | null
          created_at?: string
          door_key?: string
          event_date?: string | null
          eventbrite_event_id?: string | null
          guest_form_closes_at?: string | null
          id?: string
          luma_event_id?: string | null
          luma_url?: string | null
          name: string
          onboarding_session_id?: string | null
          organiser_id?: string | null
          organiser_key?: string
          organiser_whatsapp?: string | null
          source?: string
          start_time?: string | null
          status?: string
          updated_at?: string
          venue?: string | null
          volunteer_code?: string
          volunteer_contact?: string | null
          volunteer_meeting_point?: string | null
          volunteer_signup_open?: boolean
        }
        Update: {
          capacity?: number | null
          city?: string | null
          created_at?: string
          door_key?: string
          event_date?: string | null
          eventbrite_event_id?: string | null
          guest_form_closes_at?: string | null
          id?: string
          luma_event_id?: string | null
          luma_url?: string | null
          name?: string
          onboarding_session_id?: string | null
          organiser_id?: string | null
          organiser_key?: string
          organiser_whatsapp?: string | null
          source?: string
          start_time?: string | null
          status?: string
          updated_at?: string
          venue?: string | null
          volunteer_code?: string
          volunteer_contact?: string | null
          volunteer_meeting_point?: string | null
          volunteer_signup_open?: boolean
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
          eventbrite_answers: Json
          eventbrite_attendee_id: string | null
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
          eventbrite_answers?: Json
          eventbrite_attendee_id?: string | null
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
          eventbrite_answers?: Json
          eventbrite_attendee_id?: string | null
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
      mail_connections: {
        Row: {
          access_expires_at: string
          access_token_encrypted: string
          connected_at: string
          event_id: string
          from_address: string
          from_name: string
          id: string
          provider: string
          refresh_token_encrypted: string
          scopes: string[]
        }
        Insert: {
          access_expires_at: string
          access_token_encrypted: string
          connected_at?: string
          event_id: string
          from_address: string
          from_name?: string
          id?: string
          provider: string
          refresh_token_encrypted: string
          scopes?: string[]
        }
        Update: {
          access_expires_at?: string
          access_token_encrypted?: string
          connected_at?: string
          event_id?: string
          from_address?: string
          from_name?: string
          id?: string
          provider?: string
          refresh_token_encrypted?: string
          scopes?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "mail_connections_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_oauth_states: {
        Row: {
          created_at: string
          event_id: string
          expires_at: string
          id: string
          pkce_verifier: string
          provider: string
          state: string
        }
        Insert: {
          created_at?: string
          event_id: string
          expires_at?: string
          id?: string
          pkce_verifier: string
          provider: string
          state: string
        }
        Update: {
          created_at?: string
          event_id?: string
          expires_at?: string
          id?: string
          pkce_verifier?: string
          provider?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_oauth_states_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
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
      venues: {
        Row: {
          address: string | null
          area: string | null
          capacity_seated: number | null
          capacity_standing: number | null
          created_at: string
          fetched_at: string | null
          google_place_id: string | null
          id: string
          is_sample: boolean
          kind: string | null
          lat: number | null
          lng: number | null
          maps_url: string | null
          min_spend_usd: number | null
          name: string
          photo_attributions: Json
          photo_url: string | null
          price_band: number | null
          search_query: string | null
          source: string
          website: string | null
        }
        Insert: {
          address?: string | null
          area?: string | null
          capacity_seated?: number | null
          capacity_standing?: number | null
          created_at?: string
          fetched_at?: string | null
          google_place_id?: string | null
          id?: string
          is_sample?: boolean
          kind?: string | null
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          min_spend_usd?: number | null
          name: string
          photo_attributions?: Json
          photo_url?: string | null
          price_band?: number | null
          search_query?: string | null
          source: string
          website?: string | null
        }
        Update: {
          address?: string | null
          area?: string | null
          capacity_seated?: number | null
          capacity_standing?: number | null
          created_at?: string
          fetched_at?: string | null
          google_place_id?: string | null
          id?: string
          is_sample?: boolean
          kind?: string | null
          lat?: number | null
          lng?: number | null
          maps_url?: string | null
          min_spend_usd?: number | null
          name?: string
          photo_attributions?: Json
          photo_url?: string | null
          price_band?: number | null
          search_query?: string | null
          source?: string
          website?: string | null
        }
        Relationships: []
      }
      volunteer_clubs: {
        Row: {
          best_time: string
          city: string
          contact_label: string
          created_at: string
          focus: string
          id: string
          is_sample: boolean
          kind: string
          name: string
          size_band: string
          tags: string[]
        }
        Insert: {
          best_time?: string
          city: string
          contact_label?: string
          created_at?: string
          focus?: string
          id?: string
          is_sample?: boolean
          kind: string
          name: string
          size_band?: string
          tags?: string[]
        }
        Update: {
          best_time?: string
          city?: string
          contact_label?: string
          created_at?: string
          focus?: string
          id?: string
          is_sample?: boolean
          kind?: string
          name?: string
          size_band?: string
          tags?: string[]
        }
        Relationships: [
        ]
      }
      volunteer_emails: {
        Row: {
          body_text: string
          created_at: string
          error: string | null
          event_id: string
          id: string
          kind: string
          provider: string | null
          provider_message_id: string | null
          sent_at: string | null
          status: string
          subject: string
          to_address: string
          volunteer_id: string
        }
        Insert: {
          body_text: string
          created_at?: string
          error?: string | null
          event_id: string
          id?: string
          kind: string
          provider?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status: string
          subject: string
          to_address: string
          volunteer_id: string
        }
        Update: {
          body_text?: string
          created_at?: string
          error?: string | null
          event_id?: string
          id?: string
          kind?: string
          provider?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          to_address?: string
          volunteer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_emails_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_emails_volunteer_id_fkey"
            columns: ["volunteer_id"]
            isOneToOne: false
            referencedRelation: "volunteers"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_pool: {
        Row: {
          city: string | null
          email: string
          id: string
          joined_at: string
          name: string
          opted_in: boolean
          roles: string[]
          shifts_done: number
          updated_at: string
        }
        Insert: {
          city?: string | null
          email: string
          id?: string
          joined_at?: string
          name: string
          opted_in?: boolean
          roles?: string[]
          shifts_done?: number
          updated_at?: string
        }
        Update: {
          city?: string | null
          email?: string
          id?: string
          joined_at?: string
          name?: string
          opted_in?: boolean
          roles?: string[]
          shifts_done?: number
          updated_at?: string
        }
        Relationships: [
        ]
      }
      volunteer_roles: {
        Row: {
          brief: string
          created_at: string
          event_id: string
          id: string
          name: string
          sort: number
        }
        Insert: {
          brief?: string
          created_at?: string
          event_id: string
          id?: string
          name: string
          sort?: number
        }
        Update: {
          brief?: string
          created_at?: string
          event_id?: string
          id?: string
          name?: string
          sort?: number
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_roles_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteer_shifts: {
        Row: {
          created_at: string
          ends_at: string
          event_id: string
          id: string
          location: string | null
          needed: number
          role_id: string
          starts_at: string
        }
        Insert: {
          created_at?: string
          ends_at: string
          event_id: string
          id?: string
          location?: string | null
          needed?: number
          role_id: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          event_id?: string
          id?: string
          location?: string | null
          needed?: number
          role_id?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteer_shifts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteer_shifts_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "volunteer_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteers: {
        Row: {
          availability: string | null
          checked_in_at: string | null
          created_at: string
          email: string
          event_id: string
          id: string
          name: string
          pool_opt_in: boolean
          preferred_role_id: string | null
          responded_at: string | null
          shift_id: string | null
          source: string
          status: string
          token: string
          updated_at: string
        }
        Insert: {
          availability?: string | null
          checked_in_at?: string | null
          created_at?: string
          email: string
          event_id: string
          id?: string
          name: string
          pool_opt_in?: boolean
          preferred_role_id?: string | null
          responded_at?: string | null
          shift_id?: string | null
          source: string
          status: string
          token?: string
          updated_at?: string
        }
        Update: {
          availability?: string | null
          checked_in_at?: string | null
          created_at?: string
          email?: string
          event_id?: string
          id?: string
          name?: string
          pool_opt_in?: boolean
          preferred_role_id?: string | null
          responded_at?: string | null
          shift_id?: string | null
          source?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteers_preferred_role_id_fkey"
            columns: ["preferred_role_id"]
            isOneToOne: false
            referencedRelation: "volunteer_roles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "volunteers_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "volunteer_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_inbound: {
        Row: {
          created_at: string
          from_phone: string
          wa_message_id: string
        }
        Insert: {
          created_at?: string
          from_phone: string
          wa_message_id: string
        }
        Update: {
          created_at?: string
          from_phone?: string
          wa_message_id?: string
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
