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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      consents: {
        Row: {
          created_at: string
          granted: boolean
          id: string
          kind: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted: boolean
          id?: string
          kind: string
          user_id: string
          version: string
        }
        Update: {
          created_at?: string
          granted?: boolean
          id?: string
          kind?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      platform_roles: {
        Row: {
          created_at: string
          granted_by: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          granted_by?: string | null
          role: Database["public"]["Enums"]["platform_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          role?: Database["public"]["Enums"]["platform_role"]
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_path: string | null
          bio: string | null
          city: string | null
          completeness: number
          country_code: string
          created_at: string
          date_of_birth: string | null
          deleted_at: string | null
          embedding: string | null
          full_name: string | null
          gender: string | null
          handle: string | null
          headline: string | null
          id: string
          locale: string
          onboarding_step: number
          open_to_work: boolean
          phone: string | null
          region: string | null
          updated_at: string
          visibility: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          completeness?: number
          country_code?: string
          created_at?: string
          date_of_birth?: string | null
          deleted_at?: string | null
          embedding?: string | null
          full_name?: string | null
          gender?: string | null
          handle?: string | null
          headline?: string | null
          id: string
          locale?: string
          onboarding_step?: number
          open_to_work?: boolean
          phone?: string | null
          region?: string | null
          updated_at?: string
          visibility?: NonNullable<Json>
        }
        Update: {
          avatar_path?: string | null
          bio?: string | null
          city?: string | null
          completeness?: number
          country_code?: string
          created_at?: string
          date_of_birth?: string | null
          deleted_at?: string | null
          embedding?: string | null
          full_name?: string | null
          gender?: string | null
          handle?: string | null
          headline?: string | null
          id?: string
          locale?: string
          onboarding_step?: number
          open_to_work?: boolean
          phone?: string | null
          region?: string | null
          updated_at?: string
          visibility?: NonNullable<Json>
        }
        Relationships: []
      }
      user_personas: {
        Row: {
          created_at: string
          persona: Database["public"]["Enums"]["persona"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          persona: Database["public"]["Enums"]["persona"]
          user_id: string
        }
        Update: {
          created_at?: string
          persona?: Database["public"]["Enums"]["persona"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_platform: {
        Args: { role_name: Database["public"]["Enums"]["platform_role"] }
        Returns: boolean
      }
      purge_deleted_accounts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      restore_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      to_e164: { Args: { p: string }; Returns: string }
    }
    Enums: {
      application_status:
        | "applied"
        | "screening"
        | "interview"
        | "offer"
        | "hired"
        | "rejected"
        | "withdrawn"
      content_status:
        | "draft"
        | "in_review"
        | "published"
        | "archived"
        | "rejected"
      credential_status: "active" | "revoked" | "expired"
      job_status:
        | "draft"
        | "pending_review"
        | "published"
        | "paused"
        | "closed"
        | "rejected"
      job_type:
        | "full_time"
        | "part_time"
        | "internship"
        | "apprenticeship"
        | "contract"
        | "freelance"
        | "volunteer"
      lesson_type: "video" | "audio" | "text" | "pdf" | "quiz" | "assignment"
      org_member_role: "owner" | "admin" | "recruiter" | "instructor" | "member"
      org_type: "company" | "institution" | "startup" | "ngo"
      payment_status:
        | "pending"
        | "succeeded"
        | "failed"
        | "refunded"
        | "cancelled"
      persona:
        | "learner"
        | "job_seeker"
        | "worker"
        | "mentor"
        | "entrepreneur"
        | "instructor"
      platform_role: "admin" | "moderator" | "support" | "finance"
      skill_source:
        | "self"
        | "course"
        | "assessment"
        | "endorsement"
        | "org_verified"
      verification_status: "unverified" | "pending" | "verified" | "rejected"
      workplace_type: "onsite" | "hybrid" | "remote"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      application_status: [
        "applied",
        "screening",
        "interview",
        "offer",
        "hired",
        "rejected",
        "withdrawn",
      ],
      content_status: [
        "draft",
        "in_review",
        "published",
        "archived",
        "rejected",
      ],
      credential_status: ["active", "revoked", "expired"],
      job_status: [
        "draft",
        "pending_review",
        "published",
        "paused",
        "closed",
        "rejected",
      ],
      job_type: [
        "full_time",
        "part_time",
        "internship",
        "apprenticeship",
        "contract",
        "freelance",
        "volunteer",
      ],
      lesson_type: ["video", "audio", "text", "pdf", "quiz", "assignment"],
      org_member_role: ["owner", "admin", "recruiter", "instructor", "member"],
      org_type: ["company", "institution", "startup", "ngo"],
      payment_status: [
        "pending",
        "succeeded",
        "failed",
        "refunded",
        "cancelled",
      ],
      persona: [
        "learner",
        "job_seeker",
        "worker",
        "mentor",
        "entrepreneur",
        "instructor",
      ],
      platform_role: ["admin", "moderator", "support", "finance"],
      skill_source: [
        "self",
        "course",
        "assessment",
        "endorsement",
        "org_verified",
      ],
      verification_status: ["unverified", "pending", "verified", "rejected"],
      workplace_type: ["onsite", "hybrid", "remote"],
    },
  },
} as const
