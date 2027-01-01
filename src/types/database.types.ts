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
      ai_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_interviews: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          id: string
          job_id: string | null
          language: string
          questions: NonNullable<Json>
          status: string
          summary: Json | null
          target_role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          id?: string
          job_id?: string | null
          language?: string
          questions?: NonNullable<Json>
          status?: string
          summary?: Json | null
          target_role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          id?: string
          job_id?: string | null
          language?: string
          questions?: NonNullable<Json>
          status?: string
          summary?: Json | null
          target_role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_interviews_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_messages: {
        Row: {
          conversation_id: string | null
          cost_micro_usd: number
          created_at: string
          error: string | null
          feature: string
          id: string
          input_tokens: number
          latency_ms: number
          model: string
          output_tokens: number
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_id?: string | null
          cost_micro_usd?: number
          created_at?: string
          error?: string | null
          feature: string
          id?: string
          input_tokens?: number
          latency_ms?: number
          model?: string
          output_tokens?: number
          status?: string
          user_id?: string | null
        }
        Update: {
          conversation_id?: string | null
          cost_micro_usd?: number
          created_at?: string
          error?: string | null
          feature?: string
          id?: string
          input_tokens?: number
          latency_ms?: number
          model?: string
          output_tokens?: number
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "ai_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_provider_keys: {
        Row: {
          key_cipher: string
          key_last4: string
          provider: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          key_cipher: string
          key_last4: string
          provider: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          key_cipher?: string
          key_last4?: string
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ai_settings: {
        Row: {
          id: boolean
          model_chat: string | null
          model_fast: string | null
          monthly_budget_usd: number | null
          provider: string | null
          public_bot_enabled: boolean
          public_daily_limit: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          model_chat?: string | null
          model_fast?: string | null
          monthly_budget_usd?: number | null
          provider?: string | null
          public_bot_enabled?: boolean
          public_daily_limit?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          model_chat?: string | null
          model_fast?: string | null
          monthly_budget_usd?: number | null
          provider?: string | null
          public_bot_enabled?: boolean
          public_daily_limit?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ai_usage_daily: {
        Row: {
          cost_micro_usd: number
          day: string
          input_tokens: number
          messages: number
          output_tokens: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cost_micro_usd?: number
          day?: string
          input_tokens?: number
          messages?: number
          output_tokens?: number
          user_id: string
        }
        Update: {
          cost_micro_usd?: number
          day?: string
          input_tokens?: number
          messages?: number
          output_tokens?: number
          user_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event: string
          id: number
          props: NonNullable<Json>
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: never
          props?: NonNullable<Json>
          sent_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: never
          props?: NonNullable<Json>
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      answers: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          question_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          question_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      application_events: {
        Row: {
          actor_id: string | null
          application_id: string
          body: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["application_status"] | null
          id: string
          kind: string
          to_status: Database["public"]["Enums"]["application_status"] | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          application_id: string
          body?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: string
          kind: string
          to_status?: Database["public"]["Enums"]["application_status"] | null
        }
        Update: {
          actor_id?: string | null
          application_id?: string
          body?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["application_status"] | null
          id?: string
          kind?: string
          to_status?: Database["public"]["Enums"]["application_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "application_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_reviews: {
        Row: {
          application_id: string
          rating: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          rating?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          application_id?: string
          rating?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_reviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      applications: {
        Row: {
          answers: NonNullable<Json>
          applicant_id: string
          cover_letter: string | null
          created_at: string
          document_id: string | null
          id: string
          job_id: string
          match_explanation: Json | null
          match_score: number | null
          source: string
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          applicant_id: string
          cover_letter?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          job_id: string
          match_explanation?: Json | null
          match_score?: number | null
          source?: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          applicant_id?: string
          cover_letter?: string | null
          created_at?: string
          document_id?: string | null
          id?: string
          job_id?: string
          match_explanation?: Json | null
          match_score?: number | null
          source?: string
          status?: Database["public"]["Enums"]["application_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "applications_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          id: string
          instructions: string
          lesson_id: string
          max_points: number
          pass_percent: number
          rubric: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          instructions?: string
          lesson_id: string
          max_points?: number
          pass_percent?: number
          rubric?: NonNullable<Json>
        }
        Update: {
          id?: string
          instructions?: string
          lesson_id?: string
          max_points?: number
          pass_percent?: number
          rubric?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          id: string
          ip: unknown
          target_id: string | null
          target_type: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          ip?: unknown
          target_id?: string | null
          target_type: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          id?: string
          ip?: unknown
          target_id?: string | null
          target_type?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      cofounder_profiles: {
        Row: {
          active: boolean
          bio: string
          commitment: string
          headline: string
          sector: string | null
          skills: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string
          commitment: string
          headline: string
          sector?: string | null
          skills?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bio?: string
          commitment?: string
          headline?: string
          sector?: string | null
          skills?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cohort_invites: {
        Row: {
          accepted_at: string | null
          cohort_id: string
          created_at: string
          email: string | null
          id: string
          phone: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          cohort_id: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          token?: string
        }
        Update: {
          accepted_at?: string | null
          cohort_id?: string
          created_at?: string
          email?: string | null
          id?: string
          phone?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_invites_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_members: {
        Row: {
          cohort_id: string
          joined_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cohort_id: string
          joined_at?: string
          user_id: string
        }
        Update: {
          cohort_id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_members_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      cohorts: {
        Row: {
          course_id: string
          created_at: string
          created_by: string | null
          ends_on: string | null
          id: string
          name: string
          org_id: string
          seat_limit: number | null
          starts_on: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          id?: string
          name: string
          org_id: string
          seat_limit?: number | null
          starts_on?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          created_by?: string | null
          ends_on?: string | null
          id?: string
          name?: string
          org_id?: string
          seat_limit?: number | null
          starts_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      connections: {
        Row: {
          addressee_id: string
          created_at: string
          id: string
          requester_id: string
          responded_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          addressee_id: string
          created_at?: string
          id?: string
          requester_id: string
          responded_at?: string | null
          status?: string
        }
        Update: {
          addressee_id?: string
          created_at?: string
          id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
        }
        Relationships: []
      }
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
      conversation_members: {
        Row: {
          conversation_id: string
          joined_at: string
          last_read_at: string
          muted: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          joined_at?: string
          last_read_at?: string
          muted?: boolean
          user_id: string
        }
        Update: {
          conversation_id?: string
          joined_at?: string
          last_read_at?: string
          muted?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          application_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: string
          last_message_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          last_message_at?: string | null
        }
        Update: {
          application_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          last_message_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "conversations_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          id: string
          position: number
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          id?: string
          position?: number
          title: string
        }
        Update: {
          course_id?: string
          id?: string
          position?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_reviews: {
        Row: {
          comment: string | null
          course_id: string
          created_at: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          course_id: string
          created_at?: string
          rating: number
          user_id: string
        }
        Update: {
          comment?: string | null
          course_id?: string
          created_at?: string
          rating?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_skills: {
        Row: {
          course_id: string
          level_gained: number
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          level_gained?: number
          skill_id: string
        }
        Update: {
          course_id?: string
          level_gained?: number
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_skills_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          category_id: string | null
          certificate_enabled: boolean
          cover_path: string | null
          created_at: string
          currency: string
          description: string
          embedding: string | null
          enrollment_count: number
          est_data_mb: number
          est_minutes: number
          id: string
          instructor_id: string
          instructor_name: string | null
          language: string
          level: string
          notified_at: string | null
          owner_org_id: string | null
          price_minor: number
          published_at: string | null
          rating_avg: number
          rating_count: number
          review_notes: string | null
          search: unknown
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          subtitle: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          certificate_enabled?: boolean
          cover_path?: string | null
          created_at?: string
          currency?: string
          description?: string
          embedding?: string | null
          enrollment_count?: number
          est_data_mb?: number
          est_minutes?: number
          id?: string
          instructor_id: string
          instructor_name?: string | null
          language?: string
          level?: string
          notified_at?: string | null
          owner_org_id?: string | null
          price_minor?: number
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          review_notes?: string | null
          search?: never
          slug: string
          status?: Database["public"]["Enums"]["content_status"]
          subtitle?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string | null
          certificate_enabled?: boolean
          cover_path?: string | null
          created_at?: string
          currency?: string
          description?: string
          embedding?: string | null
          enrollment_count?: number
          est_data_mb?: number
          est_minutes?: number
          id?: string
          instructor_id?: string
          instructor_name?: string | null
          language?: string
          level?: string
          notified_at?: string | null
          owner_org_id?: string | null
          price_minor?: number
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          review_notes?: string | null
          search?: never
          slug?: string
          status?: Database["public"]["Enums"]["content_status"]
          subtitle?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_owner_org_id_fkey"
            columns: ["owner_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      credentials: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_public: boolean
          issued_at: string
          issuer_name: string
          issuer_org_id: string | null
          key_id: string
          payload: NonNullable<Json>
          revoked_reason: string | null
          signature: string
          source_ref: string | null
          status: Database["public"]["Enums"]["credential_status"]
          title: NonNullable<Json>
          type: string
          user_id: string
          verification_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          issued_at?: string
          issuer_name: string
          issuer_org_id?: string | null
          key_id: string
          payload: NonNullable<Json>
          revoked_reason?: string | null
          signature: string
          source_ref?: string | null
          status?: Database["public"]["Enums"]["credential_status"]
          title: NonNullable<Json>
          type: string
          user_id: string
          verification_code: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_public?: boolean
          issued_at?: string
          issuer_name?: string
          issuer_org_id?: string | null
          key_id?: string
          payload?: NonNullable<Json>
          revoked_reason?: string | null
          signature?: string
          source_ref?: string | null
          status?: Database["public"]["Enums"]["credential_status"]
          title?: NonNullable<Json>
          type?: string
          user_id?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "credentials_issuer_org_id_fkey"
            columns: ["issuer_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cv_analyses: {
        Row: {
          applied_at: string | null
          created_at: string
          feedback: NonNullable<Json>
          file_name: string
          id: string
          language: string
          parsed: NonNullable<Json>
          scores: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          created_at?: string
          feedback: NonNullable<Json>
          file_name: string
          id?: string
          language?: string
          parsed: NonNullable<Json>
          scores: NonNullable<Json>
          user_id: string
        }
        Update: {
          applied_at?: string | null
          created_at?: string
          feedback?: NonNullable<Json>
          file_name?: string
          id?: string
          language?: string
          parsed?: NonNullable<Json>
          scores?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      data_exports: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          ai_feedback: Json | null
          created_at: string
          id: string
          kind: string
          mime_type: string | null
          original_name: string | null
          parsed: Json | null
          size_bytes: number | null
          storage_path: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_feedback?: Json | null
          created_at?: string
          id?: string
          kind: string
          mime_type?: string | null
          original_name?: string | null
          parsed?: Json | null
          size_bytes?: number | null
          storage_path: string
          user_id: string
        }
        Update: {
          ai_feedback?: Json | null
          created_at?: string
          id?: string
          kind?: string
          mime_type?: string | null
          original_name?: string | null
          parsed?: Json | null
          size_bytes?: number | null
          storage_path?: string
          user_id?: string
        }
        Relationships: []
      }
      domain_events: {
        Row: {
          attempts: number
          created_at: string
          id: number
          last_error: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: never
          last_error?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          type: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: never
          last_error?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          type?: string
        }
        Relationships: []
      }
      educations: {
        Row: {
          created_at: string
          degree: string
          description: string | null
          end_year: number | null
          field: string | null
          id: string
          institution: string
          org_id: string | null
          start_year: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          degree: string
          description?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution: string
          org_id?: string | null
          start_year: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          degree?: string
          description?: string | null
          end_year?: number | null
          field?: string | null
          id?: string
          institution?: string
          org_id?: string | null
          start_year?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "educations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      embedding_queue: {
        Row: {
          attempts: number
          entity_id: string
          entity_type: string
          last_error: string | null
          queued_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          entity_id: string
          entity_type: string
          last_error?: string | null
          queued_at?: string
        }
        Update: {
          attempts?: number
          entity_id?: string
          entity_type?: string
          last_error?: string | null
          queued_at?: string
        }
        Relationships: []
      }
      endorsements: {
        Row: {
          comment: string | null
          created_at: string
          endorser_id: string
          skill_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          endorser_id: string
          skill_id: string
          user_id: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          endorser_id?: string
          skill_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "endorsements_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          cohort_id: string | null
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          last_lesson_id: string | null
          progress_pct: number
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cohort_id?: string | null
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          last_lesson_id?: string | null
          progress_pct?: number
          source?: string
          user_id: string
        }
        Update: {
          cohort_id?: string | null
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          last_lesson_id?: string | null
          progress_pct?: number
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_last_lesson_id_fkey"
            columns: ["last_lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      event_rsvps: {
        Row: {
          created_at: string
          event_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          status: string
          user_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          cancelled_at: string | null
          capacity: number | null
          created_at: string
          description: string
          edited_at: string | null
          ends_at: string | null
          group_id: string | null
          host_id: string
          id: string
          location: string | null
          mode: string
          starts_at: string
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          capacity?: number | null
          created_at?: string
          description?: string
          edited_at?: string | null
          ends_at?: string | null
          group_id?: string | null
          host_id: string
          id?: string
          location?: string | null
          mode: string
          starts_at: string
          title: string
          url?: string | null
        }
        Update: {
          cancelled_at?: string | null
          capacity?: number | null
          created_at?: string
          description?: string
          edited_at?: string | null
          ends_at?: string | null
          group_id?: string | null
          host_id?: string
          id?: string
          location?: string | null
          mode?: string
          starts_at?: string
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      experiences: {
        Row: {
          company: string
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          location: string | null
          org_id: string | null
          start_date: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          location?: string | null
          org_id?: string | null
          start_date: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company?: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          location?: string | null
          org_id?: string | null
          start_date?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "experiences_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      external_certificates: {
        Row: {
          code: string
          created_at: string
          id: string
          issued_on: string | null
          provider: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          issued_on?: string | null
          provider: string
          title: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          issued_on?: string | null
          provider?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      faqs: {
        Row: {
          answer: NonNullable<Json>
          created_at: string
          id: string
          position: number
          published: boolean
          question: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          created_at?: string
          id?: string
          position?: number
          published?: boolean
          question: NonNullable<Json>
        }
        Update: {
          answer?: NonNullable<Json>
          created_at?: string
          id?: string
          position?: number
          published?: boolean
          question?: NonNullable<Json>
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          followee_id: string
          follower_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          followee_id: string
          follower_id: string
        }
        Update: {
          created_at?: string
          followee_id?: string
          follower_id?: string
        }
        Relationships: []
      }
      funding_opportunities: {
        Row: {
          amount_max_minor: number | null
          amount_min_minor: number | null
          created_at: string
          created_by: string | null
          currency: string
          deadline: string | null
          description: NonNullable<Json>
          id: string
          kind: string
          link: string
          organization: string
          published: boolean
          sectors: string[]
          title: NonNullable<Json>
          verified_on: string
        }
        ComputedFields: never
        Insert: {
          amount_max_minor?: number | null
          amount_min_minor?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deadline?: string | null
          description: NonNullable<Json>
          id?: string
          kind: string
          link: string
          organization: string
          published?: boolean
          sectors?: string[]
          title: NonNullable<Json>
          verified_on?: string
        }
        Update: {
          amount_max_minor?: number | null
          amount_min_minor?: number | null
          created_at?: string
          created_by?: string | null
          currency?: string
          deadline?: string | null
          description?: NonNullable<Json>
          id?: string
          kind?: string
          link?: string
          organization?: string
          published?: boolean
          sectors?: string[]
          title?: NonNullable<Json>
          verified_on?: string
        }
        Relationships: []
      }
      gig_listings: {
        Row: {
          base_price_minor: number
          category: string
          city: string | null
          created_at: string
          currency: string
          deleted_at: string | null
          description: string
          id: string
          status: string
          title: string
          updated_at: string
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          base_price_minor: number
          category: string
          city?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string
          id?: string
          status?: string
          title: string
          updated_at?: string
          worker_id: string
        }
        Update: {
          base_price_minor?: number
          category?: string
          city?: string | null
          created_at?: string
          currency?: string
          deleted_at?: string | null
          description?: string
          id?: string
          status?: string
          title?: string
          updated_at?: string
          worker_id?: string
        }
        Relationships: []
      }
      gig_milestones: {
        Row: {
          amount_minor: number
          created_at: string
          delivered_at: string | null
          delivery_note: string | null
          dispute_reason: string | null
          funded_at: string | null
          id: string
          order_id: string | null
          position: number
          quote_id: string
          released_at: string | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          delivered_at?: string | null
          delivery_note?: string | null
          dispute_reason?: string | null
          funded_at?: string | null
          id?: string
          order_id?: string | null
          position: number
          quote_id: string
          released_at?: string | null
          status?: string
          title: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          delivered_at?: string | null
          delivery_note?: string | null
          dispute_reason?: string | null
          funded_at?: string | null
          id?: string
          order_id?: string | null
          position?: number
          quote_id?: string
          released_at?: string | null
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "gig_milestones_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gig_milestones_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "gig_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      gig_quotes: {
        Row: {
          accepted_at: string | null
          brief: string
          client_id: string
          completed_at: string | null
          created_at: string
          currency: string
          delivery_days: number | null
          id: string
          listing_id: string
          note: string | null
          quoted_at: string | null
          status: string
          total_minor: number | null
          worker_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          brief: string
          client_id: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          delivery_days?: number | null
          id?: string
          listing_id: string
          note?: string | null
          quoted_at?: string | null
          status?: string
          total_minor?: number | null
          worker_id: string
        }
        Update: {
          accepted_at?: string | null
          brief?: string
          client_id?: string
          completed_at?: string | null
          created_at?: string
          currency?: string
          delivery_days?: number | null
          id?: string
          listing_id?: string
          note?: string | null
          quoted_at?: string | null
          status?: string
          total_minor?: number | null
          worker_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gig_quotes_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "gig_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      gig_reviews: {
        Row: {
          body: string
          created_at: string
          id: string
          quote_id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          quote_id: string
          rating: number
          reviewee_id: string
          reviewer_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          quote_id?: string
          rating?: number
          reviewee_id?: string
          reviewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gig_reviews_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "gig_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      group_members: {
        Row: {
          group_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      hub_resources: {
        Row: {
          body: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          kind: string
          published: boolean
          slug: string
          summary: NonNullable<Json>
          tags: string[]
          title: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          published?: boolean
          slug: string
          summary: NonNullable<Json>
          tags?: string[]
          title: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          body?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          published?: boolean
          slug?: string
          summary?: NonNullable<Json>
          tags?: string[]
          title?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      interviews: {
        Row: {
          application_id: string
          created_at: string
          created_by: string | null
          duration_min: number
          id: string
          interviewer_ids: string[]
          location_or_link: string | null
          mode: string
          scheduled_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          created_at?: string
          created_by?: string | null
          duration_min?: number
          id?: string
          interviewer_ids?: string[]
          location_or_link?: string | null
          mode: string
          scheduled_at: string
          status?: string
        }
        Update: {
          application_id?: string
          created_at?: string
          created_by?: string | null
          duration_min?: number
          id?: string
          interviewer_ids?: string[]
          location_or_link?: string | null
          mode?: string
          scheduled_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "interviews_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "applications"
            referencedColumns: ["id"]
          },
        ]
      }
      intros: {
        Row: {
          created_at: string
          from_user: string
          id: string
          kind: string
          message: string
          responded_at: string | null
          startup_id: string | null
          status: string
          to_user: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_user: string
          id?: string
          kind: string
          message: string
          responded_at?: string | null
          startup_id?: string | null
          status?: string
          to_user: string
        }
        Update: {
          created_at?: string
          from_user?: string
          id?: string
          kind?: string
          message?: string
          responded_at?: string | null
          startup_id?: string | null
          status?: string
          to_user?: string
        }
        Relationships: [
          {
            foreignKeyName: "intros_startup_id_fkey"
            columns: ["startup_id"]
            isOneToOne: false
            referencedRelation: "startups"
            referencedColumns: ["id"]
          },
        ]
      }
      investor_profiles: {
        Row: {
          bio: string
          created_at: string
          currency: string
          decided_at: string | null
          decided_by: string | null
          firm: string
          sectors: string[]
          stages: string[]
          ticket_max_minor: number | null
          ticket_min_minor: number | null
          user_id: string
          verification: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          firm: string
          sectors?: string[]
          stages?: string[]
          ticket_max_minor?: number | null
          ticket_min_minor?: number | null
          user_id: string
          verification?: string
          website?: string | null
        }
        Update: {
          bio?: string
          created_at?: string
          currency?: string
          decided_at?: string | null
          decided_by?: string | null
          firm?: string
          sectors?: string[]
          stages?: string[]
          ticket_max_minor?: number | null
          ticket_min_minor?: number | null
          user_id?: string
          verification?: string
          website?: string | null
        }
        Relationships: []
      }
      job_alerts: {
        Row: {
          active: boolean
          channels: string[]
          created_at: string
          filters: NonNullable<Json>
          frequency: string
          id: string
          last_sent_at: string | null
          name: string
          query: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channels?: string[]
          created_at?: string
          filters?: NonNullable<Json>
          frequency?: string
          id?: string
          last_sent_at?: string | null
          name: string
          query?: string | null
          user_id: string
        }
        Update: {
          active?: boolean
          channels?: string[]
          created_at?: string
          filters?: NonNullable<Json>
          frequency?: string
          id?: string
          last_sent_at?: string | null
          name?: string
          query?: string | null
          user_id?: string
        }
        Relationships: []
      }
      job_skills: {
        Row: {
          job_id: string
          min_level: number
          required: boolean
          skill_id: string
        }
        ComputedFields: never
        Insert: {
          job_id: string
          min_level?: number
          required?: boolean
          skill_id: string
        }
        Update: {
          job_id?: string
          min_level?: number
          required?: boolean
          skill_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_skills_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "job_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          application_count: number
          apply_method: string
          apply_url: string | null
          city: string | null
          country_code: string
          created_at: string
          credit_spent: boolean
          currency: string
          description: string
          education_level: string | null
          embedding: string | null
          experience_level: string | null
          expires_at: string | null
          featured_until: string | null
          id: string
          languages: string[]
          openings: number
          org_id: string
          posted_by: string | null
          published_at: string | null
          region: string | null
          requirements: string
          responsibilities: string
          review_notes: string | null
          risk_flags: string[]
          risk_score: number
          salary_max_minor: number | null
          salary_min_minor: number | null
          salary_period: string
          salary_visible: boolean
          screening_questions: NonNullable<Json>
          search: unknown
          status: Database["public"]["Enums"]["job_status"]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          updated_at: string
          view_count: number
          workplace: Database["public"]["Enums"]["workplace_type"]
        }
        ComputedFields: never
        Insert: {
          application_count?: number
          apply_method?: string
          apply_url?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          credit_spent?: boolean
          currency?: string
          description?: string
          education_level?: string | null
          embedding?: string | null
          experience_level?: string | null
          expires_at?: string | null
          featured_until?: string | null
          id?: string
          languages?: string[]
          openings?: number
          org_id: string
          posted_by?: string | null
          published_at?: string | null
          region?: string | null
          requirements?: string
          responsibilities?: string
          review_notes?: string | null
          risk_flags?: string[]
          risk_score?: number
          salary_max_minor?: number | null
          salary_min_minor?: number | null
          salary_period?: string
          salary_visible?: boolean
          screening_questions?: NonNullable<Json>
          search?: never
          status?: Database["public"]["Enums"]["job_status"]
          title: string
          type?: Database["public"]["Enums"]["job_type"]
          updated_at?: string
          view_count?: number
          workplace?: Database["public"]["Enums"]["workplace_type"]
        }
        Update: {
          application_count?: number
          apply_method?: string
          apply_url?: string | null
          city?: string | null
          country_code?: string
          created_at?: string
          credit_spent?: boolean
          currency?: string
          description?: string
          education_level?: string | null
          embedding?: string | null
          experience_level?: string | null
          expires_at?: string | null
          featured_until?: string | null
          id?: string
          languages?: string[]
          openings?: number
          org_id?: string
          posted_by?: string | null
          published_at?: string | null
          region?: string | null
          requirements?: string
          responsibilities?: string
          review_notes?: string | null
          risk_flags?: string[]
          risk_score?: number
          salary_max_minor?: number | null
          salary_min_minor?: number | null
          salary_period?: string
          salary_visible?: boolean
          screening_questions?: NonNullable<Json>
          search?: never
          status?: Database["public"]["Enums"]["job_status"]
          title?: string
          type?: Database["public"]["Enums"]["job_type"]
          updated_at?: string
          view_count?: number
          workplace?: Database["public"]["Enums"]["workplace_type"]
        }
        Relationships: [
          {
            foreignKeyName: "jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ledger_entries: {
        Row: {
          account: string
          amount_minor: number
          created_at: string
          currency: string
          direction: string
          id: number
          memo: string | null
          order_id: string | null
          payout_id: string | null
        }
        ComputedFields: never
        Insert: {
          account: string
          amount_minor: number
          created_at?: string
          currency: string
          direction: string
          id?: never
          memo?: string | null
          order_id?: string | null
          payout_id?: string | null
        }
        Update: {
          account?: string
          amount_minor?: number
          created_at?: string
          currency?: string
          direction?: string
          id?: never
          memo?: string | null
          order_id?: string | null
          payout_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ledger_entries_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ledger_payout_fk"
            columns: ["payout_id"]
            isOneToOne: false
            referencedRelation: "payouts"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          enrollment_id: string
          lesson_id: string
          position_sec: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          enrollment_id: string
          lesson_id: string
          position_sec?: number
        }
        Update: {
          completed_at?: string | null
          enrollment_id?: string
          lesson_id?: string
          position_sec?: number
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          content: NonNullable<Json>
          course_id: string
          created_at: string
          duration_sec: number
          id: string
          is_preview: boolean
          media_path: string | null
          media_url: string | null
          module_id: string
          position: number
          size_mb: number
          title: string
          type: Database["public"]["Enums"]["lesson_type"]
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          course_id: string
          created_at?: string
          duration_sec?: number
          id?: string
          is_preview?: boolean
          media_path?: string | null
          media_url?: string | null
          module_id: string
          position?: number
          size_mb?: number
          title: string
          type: Database["public"]["Enums"]["lesson_type"]
        }
        Update: {
          content?: NonNullable<Json>
          course_id?: string
          created_at?: string
          duration_sec?: number
          id?: string
          is_preview?: boolean
          media_path?: string | null
          media_url?: string | null
          module_id?: string
          position?: number
          size_mb?: number
          title?: string
          type?: Database["public"]["Enums"]["lesson_type"]
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      mentor_profiles: {
        Row: {
          active: boolean
          bio: string
          expertise: string[]
          headline: string
          languages: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          bio?: string
          expertise?: string[]
          headline: string
          languages?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          bio?: string
          expertise?: string[]
          headline?: string
          languages?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mentorship_sessions: {
        Row: {
          created_at: string
          id: string
          mentee_id: string
          mentor_id: string
          minutes: number
          responded_at: string | null
          starts_at: string
          status: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentee_id: string
          mentor_id: string
          minutes: number
          responded_at?: string | null
          starts_at: string
          status?: string
          topic: string
        }
        Update: {
          created_at?: string
          id?: string
          mentee_id?: string
          mentor_id?: string
          minutes?: number
          responded_at?: string | null
          starts_at?: string
          status?: string
          topic?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          file_mime: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          sender_id: string
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          category: string
          email: boolean
          in_app: boolean
          push: boolean
          sms: boolean
          updated_at: string
          user_id: string
          whatsapp: boolean
        }
        ComputedFields: never
        Insert: {
          category: string
          email?: boolean
          in_app?: boolean
          push?: boolean
          sms?: boolean
          updated_at?: string
          user_id: string
          whatsapp?: boolean
        }
        Update: {
          category?: string
          email?: boolean
          in_app?: boolean
          push?: boolean
          sms?: boolean
          updated_at?: string
          user_id?: string
          whatsapp?: boolean
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: NonNullable<Json>
          category: string
          created_at: string
          data: NonNullable<Json>
          delivery_attempts: number
          email_state: string
          id: string
          in_app: boolean
          kind: string
          last_attempt_at: string | null
          link: string | null
          push_state: string
          read_at: string | null
          sms_state: string
          title: NonNullable<Json>
          user_id: string
          whatsapp_state: string
        }
        ComputedFields: never
        Insert: {
          body?: NonNullable<Json>
          category?: string
          created_at?: string
          data?: NonNullable<Json>
          delivery_attempts?: number
          email_state?: string
          id?: string
          in_app?: boolean
          kind: string
          last_attempt_at?: string | null
          link?: string | null
          push_state?: string
          read_at?: string | null
          sms_state?: string
          title: NonNullable<Json>
          user_id: string
          whatsapp_state?: string
        }
        Update: {
          body?: NonNullable<Json>
          category?: string
          created_at?: string
          data?: NonNullable<Json>
          delivery_attempts?: number
          email_state?: string
          id?: string
          in_app?: boolean
          kind?: string
          last_attempt_at?: string | null
          link?: string | null
          push_state?: string
          read_at?: string | null
          sms_state?: string
          title?: NonNullable<Json>
          user_id?: string
          whatsapp_state?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount_minor: number
          channel: string | null
          created_at: string
          currency: string
          failure_reason: string | null
          fee_minor: number
          fulfilled_at: string | null
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          org_id: string | null
          paid_at: string | null
          phone_masked: string | null
          product_id: string
          provider: string | null
          provider_ref: string | null
          receipt_emailed_at: string | null
          receipt_no: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          channel?: string | null
          created_at?: string
          currency: string
          failure_reason?: string | null
          fee_minor?: number
          fulfilled_at?: string | null
          id?: string
          idempotency_key: string
          metadata?: NonNullable<Json>
          org_id?: string | null
          paid_at?: string | null
          phone_masked?: string | null
          product_id: string
          provider?: string | null
          provider_ref?: string | null
          receipt_emailed_at?: string | null
          receipt_no?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          channel?: string | null
          created_at?: string
          currency?: string
          failure_reason?: string | null
          fee_minor?: number
          fulfilled_at?: string | null
          id?: string
          idempotency_key?: string
          metadata?: NonNullable<Json>
          org_id?: string | null
          paid_at?: string | null
          phone_masked?: string | null
          product_id?: string
          provider?: string | null
          provider_ref?: string | null
          receipt_emailed_at?: string | null
          receipt_no?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      org_job_credits: {
        Row: {
          balance: number
          org_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          org_id: string
          updated_at?: string
        }
        Update: {
          balance?: number
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_job_credits_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string | null
          expires_at: string
          id: string
          invited_by: string | null
          org_id: string
          phone: string | null
          role: Database["public"]["Enums"]["org_member_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id: string
          phone?: string | null
          role: Database["public"]["Enums"]["org_member_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          invited_by?: string | null
          org_id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["org_member_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          accepted_at: string | null
          created_at: string
          invited_by: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          invited_by?: string | null
          org_id: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          invited_by?: string | null
          org_id?: string
          role?: Database["public"]["Enums"]["org_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          address: string | null
          city: string | null
          country_code: string
          cover_path: string | null
          created_at: string
          created_by: string | null
          description: string | null
          email: string | null
          id: string
          industry: string | null
          logo_path: string | null
          name: string
          phone: string | null
          registration_number: string | null
          size_range: string | null
          slug: string
          type: Database["public"]["Enums"]["org_type"]
          updated_at: string
          verification: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          country_code?: string
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          email?: string | null
          id?: string
          industry?: string | null
          logo_path?: string | null
          name: string
          phone?: string | null
          registration_number?: string | null
          size_range?: string | null
          slug: string
          type: Database["public"]["Enums"]["org_type"]
          updated_at?: string
          verification?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          country_code?: string
          cover_path?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          email?: string | null
          id?: string
          industry?: string | null
          logo_path?: string | null
          name?: string
          phone?: string | null
          registration_number?: string | null
          size_range?: string | null
          slug?: string
          type?: Database["public"]["Enums"]["org_type"]
          updated_at?: string
          verification?: Database["public"]["Enums"]["verification_status"]
          verified_at?: string | null
          verified_by?: string | null
          website?: string | null
        }
        Relationships: []
      }
      partner_courses: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          domain: string | null
          hidden: boolean
          id: string
          level: string | null
          notified_at: string | null
          provider: string
          slug: string
          source: string
          synced_at: string
          title: string
          title_enriched: boolean
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          domain?: string | null
          hidden?: boolean
          id?: string
          level?: string | null
          notified_at?: string | null
          provider: string
          slug: string
          source?: string
          synced_at?: string
          title: string
          title_enriched?: boolean
          url: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          domain?: string | null
          hidden?: boolean
          id?: string
          level?: string | null
          notified_at?: string | null
          provider?: string
          slug?: string
          source?: string
          synced_at?: string
          title?: string
          title_enriched?: boolean
          url?: string
        }
        Relationships: []
      }
      partner_listings: {
        Row: {
          active: boolean
          city: string | null
          closes_on: string | null
          created_at: string
          created_by: string | null
          employer: string | null
          id: string
          job_type: Database["public"]["Enums"]["job_type"] | null
          kind: string
          provider: string
          slug: string
          source: string
          summary: string | null
          synced_at: string
          title: string
          title_enriched: boolean
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          city?: string | null
          closes_on?: string | null
          created_at?: string
          created_by?: string | null
          employer?: string | null
          id?: string
          job_type?: Database["public"]["Enums"]["job_type"] | null
          kind: string
          provider: string
          slug: string
          source?: string
          summary?: string | null
          synced_at?: string
          title: string
          title_enriched?: boolean
          updated_at?: string
          url: string
        }
        Update: {
          active?: boolean
          city?: string | null
          closes_on?: string | null
          created_at?: string
          created_by?: string | null
          employer?: string | null
          id?: string
          job_type?: Database["public"]["Enums"]["job_type"] | null
          kind?: string
          provider?: string
          slug?: string
          source?: string
          summary?: string | null
          synced_at?: string
          title?: string
          title_enriched?: boolean
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          event_id: string
          id: string
          order_id: string | null
          payload: NonNullable<Json>
          processed_at: string | null
          provider: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider: string
          received_at?: string
        }
        Update: {
          event_id?: string
          id?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          provider?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payouts: {
        Row: {
          amount_minor: number
          approved_by: string | null
          created_at: string
          currency: string
          decided_at: string | null
          destination: string
          id: string
          instructor_id: string
          method: string
          note: string | null
          paid_at: string | null
          payout_ref: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          approved_by?: string | null
          created_at?: string
          currency?: string
          decided_at?: string | null
          destination: string
          id?: string
          instructor_id: string
          method: string
          note?: string | null
          paid_at?: string | null
          payout_ref?: string | null
          status?: string
        }
        Update: {
          amount_minor?: number
          approved_by?: string | null
          created_at?: string
          currency?: string
          decided_at?: string | null
          destination?: string
          id?: string
          instructor_id?: string
          method?: string
          note?: string | null
          paid_at?: string | null
          payout_ref?: string | null
          status?: string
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
      portfolio_items: {
        Row: {
          created_at: string
          description: string | null
          id: string
          media_paths: string[]
          skills: string[]
          title: string
          updated_at: string
          url: string | null
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          media_paths?: string[]
          skills?: string[]
          title: string
          updated_at?: string
          url?: string | null
          user_id: string
          visibility?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          media_paths?: string[]
          skills?: string[]
          title?: string
          updated_at?: string
          url?: string | null
          user_id?: string
          visibility?: string
        }
        Relationships: []
      }
      post_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          parent_id: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_photos: {
        Row: {
          alt: string
          created_at: string
          height: number
          id: string
          path: string
          position: number
          post_id: string
          width: number
        }
        ComputedFields: never
        Insert: {
          alt?: string
          created_at?: string
          height: number
          id?: string
          path: string
          position: number
          post_id: string
          width: number
        }
        Update: {
          alt?: string
          created_at?: string
          height?: number
          id?: string
          path?: string
          position?: number
          post_id?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_photos_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          group_id: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id?: string | null
          id?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          group_id?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          active: boolean
          attributes: NonNullable<Json>
          code: string
          created_at: string
          currency: string
          id: string
          kind: string
          name: NonNullable<Json>
          price_minor: number
          ref_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          attributes?: NonNullable<Json>
          code: string
          created_at?: string
          currency?: string
          id?: string
          kind: string
          name: NonNullable<Json>
          price_minor: number
          ref_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          attributes?: NonNullable<Json>
          code?: string
          created_at?: string
          currency?: string
          id?: string
          kind?: string
          name?: NonNullable<Json>
          price_minor?: number
          ref_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profile_views: {
        Row: {
          created_at: string
          day: string
          profile_id: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          profile_id: string
          viewer_id: string
        }
        Update: {
          created_at?: string
          day?: string
          profile_id?: string
          viewer_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          analytics_opt_out: boolean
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
          goals: string[]
          handle: string | null
          headline: string | null
          id: string
          locale: string
          onboarding_step: number
          open_to_work: boolean
          phone: string | null
          region: string | null
          suspended_at: string | null
          updated_at: string
          visibility: NonNullable<Json>
          profile_completeness: Json | null
        }
        ComputedFields: "profile_completeness"
        Insert: {
          analytics_opt_out?: boolean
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
          goals?: string[]
          handle?: string | null
          headline?: string | null
          id: string
          locale?: string
          onboarding_step?: number
          open_to_work?: boolean
          phone?: string | null
          region?: string | null
          suspended_at?: string | null
          updated_at?: string
          visibility?: NonNullable<Json>
        }
        Update: {
          analytics_opt_out?: boolean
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
          goals?: string[]
          handle?: string | null
          headline?: string | null
          id?: string
          locale?: string
          onboarding_step?: number
          open_to_work?: boolean
          phone?: string | null
          region?: string | null
          suspended_at?: string | null
          updated_at?: string
          visibility?: NonNullable<Json>
        }
        Relationships: []
      }
      public_ai_usage: {
        Row: {
          day: string
          key: string
          n: number
        }
        ComputedFields: never
        Insert: {
          day?: string
          key: string
          n?: number
        }
        Update: {
          day?: string
          key?: string
          n?: number
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      questions: {
        Row: {
          accepted_answer_id: string | null
          author_id: string
          body: string
          created_at: string
          deleted_at: string | null
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          accepted_answer_id?: string | null
          author_id: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          title: string
        }
        Update: {
          accepted_answer_id?: string | null
          author_id?: string
          body?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_accepted_fk"
            columns: ["accepted_answer_id"]
            isOneToOne: false
            referencedRelation: "answers"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_answer_keys: {
        Row: {
          answer: NonNullable<Json>
          question_id: string
        }
        ComputedFields: never
        Insert: {
          answer: NonNullable<Json>
          question_id: string
        }
        Update: {
          answer?: NonNullable<Json>
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answer_keys_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: true
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_attempts: {
        Row: {
          answers: NonNullable<Json>
          id: string
          passed: boolean
          quiz_id: string
          score: number
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers: NonNullable<Json>
          id?: string
          passed: boolean
          quiz_id: string
          score: number
          submitted_at?: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          id?: string
          passed?: boolean
          quiz_id?: string
          score?: number
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          explanation: string | null
          id: string
          kind: string
          options: NonNullable<Json>
          points: number
          position: number
          prompt: string
          quiz_id: string
        }
        ComputedFields: never
        Insert: {
          explanation?: string | null
          id?: string
          kind: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          prompt: string
          quiz_id: string
        }
        Update: {
          explanation?: string | null
          id?: string
          kind?: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          prompt?: string
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          id: string
          lesson_id: string
          max_attempts: number
          pass_mark: number
          shuffle: boolean
        }
        ComputedFields: never
        Insert: {
          id?: string
          lesson_id: string
          max_attempts?: number
          pass_mark?: number
          shuffle?: boolean
        }
        Update: {
          id?: string
          lesson_id?: string
          max_attempts?: number
          pass_mark?: number
          shuffle?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: true
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      recommendations: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          recipient_id: string
          relationship: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          recipient_id: string
          relationship: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          recipient_id?: string
          relationship?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolution: string | null
          resolved_at: string | null
          resolver_id: string | null
          status: string
          target_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolution?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolution?: string | null
          resolved_at?: string | null
          resolver_id?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      saved_jobs: {
        Row: {
          created_at: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      site_banners: {
        Row: {
          active: boolean
          created_at: string
          ends_at: string | null
          id: string
          level: string
          link: string | null
          message: NonNullable<Json>
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          ends_at?: string | null
          id?: string
          level?: string
          link?: string | null
          message: NonNullable<Json>
          starts_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          ends_at?: string | null
          id?: string
          level?: string
          link?: string | null
          message?: NonNullable<Json>
          starts_at?: string
        }
        Relationships: []
      }
      skill_categories: {
        Row: {
          created_at: string
          id: string
          name: NonNullable<Json>
          parent_id: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: NonNullable<Json>
          parent_id?: string | null
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: NonNullable<Json>
          parent_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "skill_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      skills: {
        Row: {
          aliases: string[]
          category_id: string | null
          created_at: string
          description: Json | null
          embedding: string | null
          esco_uri: string | null
          id: string
          is_custom: boolean
          name: NonNullable<Json>
          search: unknown
          search_text: string | null
          slug: string
        }
        ComputedFields: never
        Insert: {
          aliases?: string[]
          category_id?: string | null
          created_at?: string
          description?: Json | null
          embedding?: string | null
          esco_uri?: string | null
          id?: string
          is_custom?: boolean
          name: NonNullable<Json>
          search?: never
          search_text?: never
          slug: string
        }
        Update: {
          aliases?: string[]
          category_id?: string | null
          created_at?: string
          description?: Json | null
          embedding?: string | null
          esco_uri?: string | null
          id?: string
          is_custom?: boolean
          name?: NonNullable<Json>
          search?: never
          search_text?: never
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "skills_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "skill_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_login_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          id: string
          purpose: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          purpose?: string
          used_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          purpose?: string
          used_at?: string | null
        }
        Relationships: []
      }
      startups: {
        Row: {
          city: string | null
          created_at: string
          description: string
          hidden_reason: string | null
          id: string
          looking_for: string[]
          name: string
          owner_id: string
          sector: string | null
          slug: string
          stage: string
          status: string
          tagline: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          description?: string
          hidden_reason?: string | null
          id?: string
          looking_for?: string[]
          name: string
          owner_id: string
          sector?: string | null
          slug: string
          stage: string
          status?: string
          tagline: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          city?: string | null
          created_at?: string
          description?: string
          hidden_reason?: string | null
          id?: string
          looking_for?: string[]
          name?: string
          owner_id?: string
          sector?: string | null
          slug?: string
          stage?: string
          status?: string
          tagline?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      submissions: {
        Row: {
          assignment_id: string
          body: string | null
          feedback: string | null
          file_path: string | null
          grade: number | null
          graded_at: string | null
          grader_id: string | null
          id: string
          status: string
          submitted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          body?: string | null
          feedback?: string | null
          file_path?: string | null
          grade?: number | null
          graded_at?: string | null
          grader_id?: string | null
          id?: string
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          assignment_id?: string
          body?: string | null
          feedback?: string | null
          file_path?: string | null
          grade?: number | null
          graded_at?: string | null
          grader_id?: string | null
          id?: string
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          created_at: string
          current_period_end: string
          id: string
          last_order_id: string | null
          plan: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end: string
          id?: string
          last_order_id?: string | null
          plan?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string
          id?: string
          last_order_id?: string | null
          plan?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_last_order_id_fkey"
            columns: ["last_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          created_at: string
          email: string
          id: string
          locale: string
          message: string
          name: string
          replied_at: string | null
          replied_by: string | null
          reply: string | null
          sender_key: string
          status: string
          topic: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          locale?: string
          message: string
          name: string
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          sender_key: string
          status?: string
          topic: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          locale?: string
          message?: string
          name?: string
          replied_at?: string | null
          replied_by?: string | null
          reply?: string | null
          sender_key?: string
          status?: string
          topic?: string
          user_id?: string | null
        }
        Relationships: []
      }
      talent_invites: {
        Row: {
          created_at: string
          id: string
          invited_by: string | null
          job_id: string
          org_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invited_by?: string | null
          job_id: string
          org_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invited_by?: string | null
          job_id?: string
          org_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "talent_invites_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "talent_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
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
      user_skills: {
        Row: {
          created_at: string
          endorsement_count: number
          evidence_ref: string | null
          level: number
          skill_id: string
          source: Database["public"]["Enums"]["skill_source"]
          user_id: string
          verified_by_org: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endorsement_count?: number
          evidence_ref?: string | null
          level?: number
          skill_id: string
          source?: Database["public"]["Enums"]["skill_source"]
          user_id: string
          verified_by_org?: string | null
        }
        Update: {
          created_at?: string
          endorsement_count?: number
          evidence_ref?: string | null
          level?: number
          skill_id?: string
          source?: Database["public"]["Enums"]["skill_source"]
          user_id?: string
          verified_by_org?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_skills_skill_id_fkey"
            columns: ["skill_id"]
            isOneToOne: false
            referencedRelation: "skills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_skills_verified_by_org_fkey"
            columns: ["verified_by_org"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      verification_requests: {
        Row: {
          created_at: string
          documents: string[]
          id: string
          notes: string | null
          org_id: string
          requested_by: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          status: Database["public"]["Enums"]["verification_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          documents: string[]
          id?: string
          notes?: string | null
          org_id: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          created_at?: string
          documents?: string[]
          id?: string
          notes?: string | null
          org_id?: string
          requested_by?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: [
          {
            foreignKeyName: "verification_requests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_answer: { Args: { p_answer: string }; Returns: undefined }
      accept_cohort_invite: { Args: { p_token: string }; Returns: string }
      accept_org_invite: { Args: { p_token: string }; Returns: string }
      add_application_note: {
        Args: { p_app: string; p_body: string }
        Returns: undefined
      }
      add_comment: {
        Args: { p_body: string; p_parent?: string; p_post: string }
        Returns: string
      }
      admin_announce: {
        Args: {
          p_audience?: string
          p_body: Json
          p_city?: string
          p_link: string
          p_title: Json
        }
        Returns: number
      }
      admin_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_decide_investor: {
        Args: { p_user: string; p_verify: boolean }
        Returns: undefined
      }
      admin_delete_banner: { Args: { p_id: string }; Returns: undefined }
      admin_delete_faq: { Args: { p_id: string }; Returns: undefined }
      admin_find_users: {
        Args: { p_limit?: number; p_q: string }
        Returns: {
          city: string
          created_at: string
          email: string
          full_name: string
          handle: string
          id: string
          phone: string
          roles: string[]
          suspended_at: string
        }[]
      }
      admin_list_investor_applications: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_users: {
        Args: {
          p_filter?: string
          p_limit?: number
          p_offset?: number
          p_q: string
        }
        Returns: {
          city: string
          completeness: number
          created_at: string
          email: string
          full_name: string
          handle: string
          id: string
          last_sign_in_at: string
          phone: string
          roles: string[]
          suspended_at: string
          total: number
        }[]
      }
      admin_live_content: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_q?: string
          p_type: string
        }
        Returns: {
          created_at: string
          id: string
          label: string
          link: string
          owner: string
          status: string
          total: number
        }[]
      }
      admin_partner_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_save_banner: {
        Args: {
          p_active: boolean
          p_ends: string
          p_id: string
          p_level: string
          p_link: string
          p_message: Json
          p_starts: string
        }
        Returns: string
      }
      admin_save_faq: {
        Args: {
          p_answer: Json
          p_id: string
          p_position: number
          p_published: boolean
          p_question: Json
        }
        Returns: string
      }
      admin_save_funding: {
        Args: {
          p_currency: string
          p_deadline: string
          p_desc: Json
          p_id: string
          p_kind: string
          p_link: string
          p_max: number
          p_min: number
          p_org: string
          p_published: boolean
          p_sectors: string[]
          p_title: Json
        }
        Returns: string
      }
      admin_save_resource: {
        Args: {
          p_body: Json
          p_id: string
          p_kind: string
          p_published: boolean
          p_slug: string
          p_summary: Json
          p_tags: string[]
          p_title: Json
        }
        Returns: string
      }
      admin_set_flag: {
        Args: { p_enabled: boolean; p_key: string }
        Returns: undefined
      }
      admin_set_role: {
        Args: {
          p_grant: boolean
          p_role: Database["public"]["Enums"]["platform_role"]
          p_user: string
        }
        Returns: undefined
      }
      admin_set_startup_status: {
        Args: { p_id: string; p_reason: string; p_status: string }
        Returns: undefined
      }
      admin_set_suspended: {
        Args: { p_reason?: string; p_suspended: boolean; p_user: string }
        Returns: undefined
      }
      admin_stats: { Args: { p_days?: number }; Returns: Json }
      admin_user_detail: { Args: { p_user: string }; Returns: Json }
      ai_consume_quota: { Args: { p_user: string }; Returns: Json }
      ai_daily_limit: { Args: { p_user: string }; Returns: number }
      ai_month_cost_micro: { Args: Record<PropertyKey, never>; Returns: number }
      ai_record_call: {
        Args: {
          p_conversation?: string
          p_cost: number
          p_error?: string
          p_feature: string
          p_in: number
          p_latency: number
          p_model: string
          p_out: number
          p_status?: string
          p_user: string
        }
        Returns: undefined
      }
      ai_usage_summary: { Args: { p_days?: number }; Returns: Json }
      answer_question: {
        Args: { p_body: string; p_question: string }
        Returns: string
      }
      answer_support_ticket: {
        Args: { p_id: string; p_reply: string }
        Returns: undefined
      }
      application_document_path: { Args: { p_app: string }; Returns: string }
      application_job: { Args: { p_app: string }; Returns: string }
      application_status_label: {
        Args: { p_status: Database["public"]["Enums"]["application_status"] }
        Returns: Json
      }
      apply_investor: {
        Args: {
          p_bio: string
          p_firm: string
          p_max: number
          p_min: number
          p_sectors: string[]
          p_stages: string[]
          p_website: string
        }
        Returns: undefined
      }
      apply_status_change: {
        Args: {
          p_app: string
          p_body: string
          p_status: Database["public"]["Enums"]["application_status"]
        }
        Returns: undefined
      }
      apply_to_job: {
        Args: {
          p_answers: Json
          p_cover: string
          p_document: string
          p_job: string
        }
        Returns: string
      }
      archive_course: { Args: { p_course: string }; Returns: undefined }
      ask_question: {
        Args: { p_body: string; p_title: string }
        Returns: string
      }
      assignment_course: { Args: { p_assignment: string }; Returns: string }
      auto_release_gig_milestones: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      block_user: { Args: { p_user: string }; Returns: undefined }
      bot_pause_alerts: { Args: { p_user: string }; Returns: number }
      bot_search_jobs: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          city: string
          id: string
          org: string
          title: string
        }[]
      }
      bot_user_by_phone: { Args: { p_phone: string }; Returns: string }
      bulk_reject: {
        Args: { p_apps: string[]; p_message: string }
        Returns: number
      }
      bump_job_view: { Args: { p_job: string }; Returns: undefined }
      can_access_conversation: { Args: { p_conv: string }; Returns: boolean }
      can_curate: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_manage_application: { Args: { p_app: string }; Returns: boolean }
      can_manage_job: { Args: { p_job: string }; Returns: boolean }
      can_message: { Args: { a: string; b: string }; Returns: boolean }
      can_support: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_upload_message_file: { Args: { p_name: string }; Returns: boolean }
      can_upload_post_photo: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_event: { Args: { p_event: string }; Returns: undefined }
      cancel_gig_quote: { Args: { p_quote: string }; Returns: undefined }
      cancel_interview: { Args: { p_interview: string }; Returns: undefined }
      claim_analytics_events: {
        Args: { p_limit?: number }
        Returns: {
          created_at: string
          event: string
          id: number
          props: Json
          user_id: string
        }[]
      }
      claim_embedding_batch: {
        Args: { p_limit?: number }
        Returns: {
          entity_id: string
          entity_type: string
        }[]
      }
      claim_notification_deliveries: {
        Args: { p_limit?: number }
        Returns: {
          body: NonNullable<Json>
          category: string
          created_at: string
          data: NonNullable<Json>
          delivery_attempts: number
          email_state: string
          id: string
          in_app: boolean
          kind: string
          last_attempt_at: string | null
          link: string | null
          push_state: string
          read_at: string | null
          sms_state: string
          title: NonNullable<Json>
          user_id: string
          whatsapp_state: string
        }[]
        SetofOptions: {
          from: "*"
          to: "notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cohort_progress: {
        Args: { p_cohort: string }
        Returns: {
          completed_at: string
          full_name: string
          progress_pct: number
          user_id: string
        }[]
      }
      complete_lesson: { Args: { p_lesson: string }; Returns: Json }
      conversation_info: { Args: { p_conv: string }; Returns: Json }
      course_analytics: { Args: { p_course: string }; Returns: Json }
      course_is_published: { Args: { p_course: string }; Returns: boolean }
      course_outline: {
        Args: { p_course: string }
        Returns: {
          duration_sec: number
          is_preview: boolean
          lesson_id: string
          lesson_position: number
          lesson_title: string
          module_id: string
          module_position: number
          module_title: string
          size_mb: number
          type: Database["public"]["Enums"]["lesson_type"]
        }[]
      }
      create_event: {
        Args: {
          p_capacity: number
          p_description: string
          p_ends: string
          p_group: string
          p_location: string
          p_mode: string
          p_starts: string
          p_title: string
          p_url: string
        }
        Returns: string
      }
      create_group: {
        Args: { p_description: string; p_name: string }
        Returns: string
      }
      create_order: {
        Args: {
          p_key: string
          p_meta?: Json
          p_org?: string
          p_product: string
        }
        Returns: {
          amount_minor: number
          channel: string | null
          created_at: string
          currency: string
          failure_reason: string | null
          fee_minor: number
          fulfilled_at: string | null
          id: string
          idempotency_key: string
          metadata: NonNullable<Json>
          org_id: string | null
          paid_at: string | null
          phone_masked: string | null
          product_id: string
          provider: string | null
          provider_ref: string | null
          receipt_emailed_at: string | null
          receipt_no: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_organization: {
        Args: {
          p_city?: string
          p_country?: string
          p_name: string
          p_type: Database["public"]["Enums"]["org_type"]
        }
        Returns: {
          address: string | null
          city: string | null
          country_code: string
          cover_path: string | null
          created_at: string
          created_by: string | null
          description: string | null
          email: string | null
          id: string
          industry: string | null
          logo_path: string | null
          name: string
          phone: string | null
          registration_number: string | null
          size_range: string | null
          slug: string
          type: Database["public"]["Enums"]["org_type"]
          updated_at: string
          verification: Database["public"]["Enums"]["verification_status"]
          verified_at: string | null
          verified_by: string | null
          website: string | null
        }
        SetofOptions: {
          from: "*"
          to: "organizations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_post: {
        Args: { p_body: string; p_group?: string; p_photos?: Json }
        Returns: string
      }
      create_support_ticket: {
        Args: {
          p_email: string
          p_key: string
          p_locale: string
          p_message: string
          p_name: string
          p_topic: string
          p_user: string
        }
        Returns: string
      }
      decide_payout: {
        Args: {
          p_action: string
          p_note?: string
          p_payout: string
          p_ref?: string
        }
        Returns: undefined
      }
      delete_comment: { Args: { p_comment: string }; Returns: undefined }
      delete_gig_listing: { Args: { p_id: string }; Returns: undefined }
      delete_group: { Args: { p_group: string }; Returns: undefined }
      delete_post: { Args: { p_post: string }; Returns: undefined }
      delete_question_content: {
        Args: { p_id: string; p_kind: string }
        Returns: undefined
      }
      delete_startup: { Args: { p_id: string }; Returns: undefined }
      deliver_gig_milestone: {
        Args: { p_milestone: string; p_note: string }
        Returns: undefined
      }
      display_name: { Args: { p_user: string }; Returns: string }
      dispute_gig_milestone: {
        Args: { p_milestone: string; p_reason: string }
        Returns: undefined
      }
      do_release_milestone: {
        Args: { p_milestone: string; p_reason: string }
        Returns: undefined
      }
      embedding_failed: {
        Args: { p_error: string; p_id: string; p_type: string }
        Returns: undefined
      }
      embedding_source: {
        Args: { p_id: string; p_type: string }
        Returns: string
      }
      emit_event: {
        Args: { p_payload: Json; p_type: string }
        Returns: undefined
      }
      endorse_skill: {
        Args: { p_comment?: string; p_skill: string; p_user: string }
        Returns: undefined
      }
      enroll_in_course: { Args: { p_course: string }; Returns: string }
      expire_jobs: { Args: Record<PropertyKey, never>; Returns: number }
      export_job_applicants: { Args: { p_job: string }; Returns: Json }
      export_my_data: { Args: Record<PropertyKey, never>; Returns: Json }
      export_my_data_core: { Args: Record<PropertyKey, never>; Returns: Json }
      fail_order: {
        Args: {
          p_order: string
          p_reason?: string
          p_status: Database["public"]["Enums"]["payment_status"]
        }
        Returns: Json
      }
      finance_summary: { Args: { p_days?: number }; Returns: Json }
      fulfil_order: { Args: { p_fee?: number; p_order: string }; Returns: Json }
      get_candidate: { Args: { p_app: string }; Returns: Json }
      get_feed: {
        Args: { p_before?: string; p_group?: string; p_scope?: string }
        Returns: Json
      }
      get_gig: { Args: { p_id: string }; Returns: Json }
      get_gig_quote: { Args: { p_id: string }; Returns: Json }
      get_invite_preview: {
        Args: { p_token: string }
        Returns: {
          org_name: string
          org_slug: string
          reason: string
          role: Database["public"]["Enums"]["org_member_role"]
          valid: boolean
        }[]
      }
      get_my_application: { Args: { p_id: string }; Returns: Json }
      get_post: { Args: { p_post: string }; Returns: Json }
      get_public_job: { Args: { p_id: string }; Returns: Json }
      get_public_profile: { Args: { p_handle: string }; Returns: Json }
      get_question: { Args: { p_id: string }; Returns: Json }
      get_startup: { Args: { p_slug: string }; Returns: Json }
      gig_fee_bps: { Args: Record<PropertyKey, never>; Returns: number }
      grade_submission: {
        Args: { p_feedback: string; p_grade: number; p_submission: string }
        Returns: Json
      }
      has_org_role: {
        Args: {
          p_org: string
          p_roles: Database["public"]["Enums"]["org_member_role"][]
        }
        Returns: boolean
      }
      has_plus: { Args: { p_user: string }; Returns: boolean }
      hidden_from_me: { Args: { author: string }; Returns: boolean }
      immutable_unaccent: { Args: { p: string }; Returns: string }
      instructor_earnings: { Args: { p_user: string }; Returns: Json }
      invite_candidate: {
        Args: { p_job: string; p_user: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_applicant: { Args: { p_app: string }; Returns: boolean }
      is_blocked_between: { Args: { a: string; b: string }; Returns: boolean }
      is_course_staff: { Args: { p_course: string }; Returns: boolean }
      is_enrolled: { Args: { p_course: string }; Returns: boolean }
      is_finance: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_org_member: { Args: { p_org: string }; Returns: boolean }
      is_platform: {
        Args: { role_name: Database["public"]["Enums"]["platform_role"] }
        Returns: boolean
      }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      job_applications: {
        Args: { p_job: string }
        Returns: {
          applicant_id: string
          city: string
          created_at: string
          full_name: string
          headline: string
          id: string
          match_score: number
          next_interview: string
          rating: number
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }[]
      }
      job_is_open: { Args: { p_job: string }; Returns: boolean }
      job_match: { Args: { p_job: string; p_user: string }; Returns: Json }
      job_org: { Args: { p_job: string }; Returns: string }
      job_search_ids: {
        Args: { p_filters: Json; p_query: string; p_since?: string }
        Returns: {
          id: string
          rank: number
        }[]
      }
      jobs_by_ids: {
        Args: { p_ids: string[] }
        Returns: {
          city: string
          currency: string
          id: string
          match_score: number
          org_name: string
          org_verified: boolean
          salary_max_minor: number
          salary_min_minor: number
          salary_period: string
          salary_visible: boolean
          title: string
          type: Database["public"]["Enums"]["job_type"]
          workplace: Database["public"]["Enums"]["workplace_type"]
        }[]
      }
      leave_gig_review: {
        Args: { p_body: string; p_quote: string; p_rating: number }
        Returns: undefined
      }
      lesson_course: { Args: { p_lesson: string }; Returns: string }
      lesson_visible: { Args: { p_lesson: string }; Returns: boolean }
      linkable_handles: { Args: { p_handles: string[] }; Returns: string[] }
      list_cofounders: { Args: { p_q?: string }; Returns: Json }
      list_events: { Args: { p_past?: boolean }; Returns: Json }
      list_gig_disputes: { Args: Record<PropertyKey, never>; Returns: Json }
      list_gigs: { Args: { p_category?: string; p_q?: string }; Returns: Json }
      list_groups: { Args: Record<PropertyKey, never>; Returns: Json }
      list_investors: { Args: Record<PropertyKey, never>; Returns: Json }
      list_mentors: { Args: { p_q?: string }; Returns: Json }
      list_questions: { Args: { p_q?: string }; Returns: Json }
      list_startups: {
        Args: { p_looking?: string; p_q?: string; p_stage?: string }
        Returns: Json
      }
      mark_analytics_sent: { Args: { p_ids: number[] }; Returns: undefined }
      mark_conversation_read: { Args: { p_conv: string }; Returns: undefined }
      mark_lesson_done: {
        Args: { p_lesson: string; p_user: string }
        Returns: Json
      }
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number }
      match_candidates_for_job: {
        Args: { p_job: string; p_limit?: number }
        Returns: {
          city: string
          full_name: string
          headline: string
          matched: number
          score: number
          total: number
          user_id: string
        }[]
      }
      match_job_for_me: { Args: { p_job: string }; Returns: Json }
      mention_targets: {
        Args: { p_actor: string; p_before?: string; p_text: string }
        Returns: string[]
      }
      mentioned_handles: { Args: { p_text: string }; Returns: string[] }
      moderation_queue: {
        Args: Record<PropertyKey, never>
        Returns: {
          apply_method: string
          apply_url: string
          city: string
          created_at: string
          description: string
          id: string
          org_id: string
          org_name: string
          org_slug: string
          org_verified: boolean
          risk_flags: string[]
          risk_score: number
          title: string
          type: Database["public"]["Enums"]["job_type"]
        }[]
      }
      module_course: { Args: { p_module: string }; Returns: string }
      move_application: {
        Args: {
          p_app: string
          p_note?: string
          p_status: Database["public"]["Enums"]["application_status"]
        }
        Returns: undefined
      }
      my_ai_quota: { Args: Record<PropertyKey, never>; Returns: Json }
      my_analytics_opt_out: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      my_applications: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          job_id: string
          job_status: Database["public"]["Enums"]["job_status"]
          job_title: string
          match_score: number
          next_interview: string
          org_name: string
          org_slug: string
          org_verified: boolean
          status: Database["public"]["Enums"]["application_status"]
          updated_at: string
        }[]
      }
      my_cofounder_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      my_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          application_id: string
          counterpart: string
          id: string
          kind: string
          last_message_at: string
          last_preview: string
          title: string
          unread: number
        }[]
      }
      my_earnings: { Args: Record<PropertyKey, never>; Returns: Json }
      my_gig_listings: { Args: Record<PropertyKey, never>; Returns: Json }
      my_gig_quotes: { Args: Record<PropertyKey, never>; Returns: Json }
      my_intros: { Args: Record<PropertyKey, never>; Returns: Json }
      my_investor_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      my_job_matches: {
        Args: { p_ids: string[] }
        Returns: {
          job_id: string
          matched: number
          missing: number
          partial: number
          score: number
          semantic: boolean
          total: number
        }[]
      }
      my_mentor_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      my_network: { Args: Record<PropertyKey, never>; Returns: Json }
      my_profile_completeness: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_profile_views: { Args: { p_days?: number }; Returns: Json }
      my_recommendations: { Args: Record<PropertyKey, never>; Returns: Json }
      my_saved_jobs: {
        Args: Record<PropertyKey, never>
        Returns: {
          city: string
          id: string
          org_name: string
          org_slug: string
          org_verified: boolean
          saved_at: string
          status: Database["public"]["Enums"]["job_status"]
          title: string
          type: Database["public"]["Enums"]["job_type"]
          workplace: Database["public"]["Enums"]["workplace_type"]
        }[]
      }
      my_sessions: { Args: Record<PropertyKey, never>; Returns: Json }
      my_startups: { Args: Record<PropertyKey, never>; Returns: Json }
      my_suspended: { Args: Record<PropertyKey, never>; Returns: boolean }
      notification_category: { Args: { p_kind: string }; Returns: string }
      notify_about_post: {
        Args: {
          p_actor: string
          p_kind: string
          p_link: string
          p_once?: boolean
          p_post: string
          p_text: string
          p_title: Json
          p_to: string
        }
        Returns: undefined
      }
      notify_new_courses: { Args: Record<PropertyKey, never>; Returns: number }
      notify_user: {
        Args: {
          p_body: Json
          p_data?: Json
          p_kind: string
          p_link: string
          p_title: Json
          p_user: string
        }
        Returns: undefined
      }
      notify_user_channels: {
        Args: {
          p_body: Json
          p_channels: string[]
          p_data: Json
          p_kind: string
          p_link: string
          p_title: Json
          p_user: string
        }
        Returns: undefined
      }
      open_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          details: string
          id: string
          reason: string
          reports_on_target: number
          target_id: string
          target_label: string
          target_type: string
        }[]
      }
      org_roster: {
        Args: { p_org: string }
        Returns: {
          contact: string
          display_name: string
          joined_at: string
          role: Database["public"]["Enums"]["org_member_role"]
          user_id: string
        }[]
      }
      people_you_may_know: { Args: { p_limit?: number }; Returns: Json }
      person_json: { Args: { u: string }; Returns: Json }
      portfolio_paths_ok: {
        Args: { p_paths: string[]; p_user: string }
        Returns: boolean
      }
      post_photos_json: { Args: { p_post: string }; Returns: Json }
      post_reactions: { Args: { p_posts: string[] }; Returns: Json }
      process_job_alerts: { Args: { p_frequency: string }; Returns: number }
      profile_completeness: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      public_ai_consume: {
        Args: { p_key: string; p_limit: number }
        Returns: Json
      }
      public_recommendations: { Args: { p_user: string }; Returns: Json }
      purge_deleted_accounts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      question_course: { Args: { p_question: string }; Returns: string }
      quiz_course: { Args: { p_quiz: string }; Returns: string }
      rate_application: {
        Args: { p_app: string; p_rating: number }
        Returns: undefined
      }
      react_post: {
        Args: { p_post: string; p_reaction?: string }
        Returns: string
      }
      record_profile_view: { Args: { p_profile: string }; Returns: undefined }
      release_gig_milestone: {
        Args: { p_milestone: string }
        Returns: undefined
      }
      remove_connection: { Args: { p_user: string }; Returns: undefined }
      remove_content: {
        Args: { p_id: string; p_reason: string; p_type: string }
        Returns: undefined
      }
      report_content: {
        Args: {
          p_details?: string
          p_id: string
          p_reason: string
          p_type: string
        }
        Returns: undefined
      }
      report_message: {
        Args: { p_details?: string; p_message: string; p_reason: string }
        Returns: undefined
      }
      report_target: {
        Args: {
          p_details?: string
          p_id: string
          p_reason: string
          p_type: string
        }
        Returns: undefined
      }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      request_connection: { Args: { p_user: string }; Returns: string }
      request_gig_quote: {
        Args: { p_brief: string; p_listing: string }
        Returns: string
      }
      request_payout: {
        Args: { p_amount: number; p_destination: string; p_method: string }
        Returns: string
      }
      request_session: {
        Args: {
          p_mentor: string
          p_minutes: number
          p_starts: string
          p_topic: string
        }
        Returns: string
      }
      require_user: { Args: Record<PropertyKey, never>; Returns: string }
      resolve_gig_dispute: {
        Args: { p_action: string; p_milestone: string; p_note: string }
        Returns: undefined
      }
      resolve_report: {
        Args: {
          p_dismiss: boolean
          p_report: string
          p_resolution: string
          p_takedown?: boolean
        }
        Returns: undefined
      }
      respond_connection: {
        Args: { p_accept: boolean; p_user: string }
        Returns: undefined
      }
      respond_gig_quote: {
        Args: { p_accept: boolean; p_quote: string }
        Returns: undefined
      }
      respond_intro: {
        Args: { p_accept: boolean; p_id: string }
        Returns: undefined
      }
      respond_recommendation: {
        Args: { p_id: string; p_visible: boolean }
        Returns: undefined
      }
      restore_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      review_course: {
        Args: { p_approve: boolean; p_course: string; p_notes: string }
        Returns: undefined
      }
      review_job: {
        Args: { p_approve: boolean; p_job: string; p_notes?: string }
        Returns: undefined
      }
      review_verification_request: {
        Args: { p_approve: boolean; p_notes?: string; p_request: string }
        Returns: undefined
      }
      revoke_credential: {
        Args: { p_code: string; p_reason: string }
        Returns: undefined
      }
      rsvp_event: {
        Args: { p_event: string; p_status: string }
        Returns: undefined
      }
      save_cofounder_profile: {
        Args: {
          p_active: boolean
          p_bio: string
          p_commitment: string
          p_headline: string
          p_sector: string
          p_skills: string[]
        }
        Returns: undefined
      }
      save_gig_listing: {
        Args: {
          p_category: string
          p_city: string
          p_description: string
          p_id: string
          p_price: number
          p_status: string
          p_title: string
        }
        Returns: string
      }
      save_lesson_position: {
        Args: { p_lesson: string; p_sec: number }
        Returns: undefined
      }
      save_mentor_profile: {
        Args: {
          p_active: boolean
          p_bio: string
          p_expertise: string[]
          p_headline: string
          p_languages: string[]
        }
        Returns: undefined
      }
      save_notification_preferences: {
        Args: { p_prefs: Json }
        Returns: undefined
      }
      save_post_photos: {
        Args: { p_author: string; p_photos: Json; p_post: string }
        Returns: undefined
      }
      save_startup: {
        Args: {
          p_city: string
          p_description: string
          p_id: string
          p_looking: string[]
          p_name: string
          p_sector: string
          p_stage: string
          p_tagline: string
          p_website: string
        }
        Returns: string
      }
      schedule_interview: {
        Args: {
          p_app: string
          p_at: string
          p_duration: number
          p_interviewers: string[]
          p_location: string
          p_mode: string
        }
        Returns: string
      }
      search_courses: {
        Args: {
          p_category?: string
          p_language?: string
          p_level?: string
          p_limit?: number
          p_offset?: number
          p_price?: string
          p_query?: string
          p_sort?: string
        }
        Returns: {
          category_id: string | null
          certificate_enabled: boolean
          cover_path: string | null
          created_at: string
          currency: string
          description: string
          embedding: string | null
          enrollment_count: number
          est_data_mb: number
          est_minutes: number
          id: string
          instructor_id: string
          instructor_name: string | null
          language: string
          level: string
          notified_at: string | null
          owner_org_id: string | null
          price_minor: number
          published_at: string | null
          rating_avg: number
          rating_count: number
          review_notes: string | null
          search: unknown
          slug: string
          status: Database["public"]["Enums"]["content_status"]
          subtitle: string | null
          title: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "courses"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      search_jobs: {
        Args: {
          p_filters?: Json
          p_limit?: number
          p_offset?: number
          p_query?: string
          p_sort?: string
        }
        Returns: {
          city: string
          currency: string
          featured: boolean
          id: string
          match_score: number
          org_id: string
          org_name: string
          org_slug: string
          org_verified: boolean
          published_at: string
          region: string
          salary_max_minor: number
          salary_min_minor: number
          salary_period: string
          salary_visible: boolean
          saved: boolean
          title: string
          total: number
          type: Database["public"]["Enums"]["job_type"]
          workplace: Database["public"]["Enums"]["workplace_type"]
        }[]
      }
      search_people: { Args: { p_q?: string }; Returns: Json }
      search_skills: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          category_id: string
          id: string
          name: Json
          slug: string
        }[]
      }
      search_talent: {
        Args: {
          p_city?: string
          p_limit?: number
          p_offset?: number
          p_org: string
          p_query?: string
          p_skill_ids?: string[]
        }
        Returns: {
          city: string
          full_name: string
          handle: string
          headline: string
          region: string
          skills: Json
          total: number
          user_id: string
        }[]
      }
      semantic_courses: {
        Args: { p_embedding: string; p_limit?: number }
        Returns: {
          id: string
          similarity: number
        }[]
      }
      semantic_jobs: {
        Args: { p_embedding: string; p_limit?: number }
        Returns: {
          id: string
          similarity: number
        }[]
      }
      send_intro: {
        Args: {
          p_kind: string
          p_message: string
          p_startup: string
          p_to: string
        }
        Returns: string
      }
      send_message: {
        Args: {
          p_body: string
          p_conv: string
          p_file_name?: string
          p_file_path?: string
        }
        Returns: string
      }
      set_analytics_opt_out: { Args: { p_out: boolean }; Returns: undefined }
      set_embedding: {
        Args: { p_id: string; p_type: string; p_vec: string }
        Returns: undefined
      }
      set_follow: {
        Args: { p_follow: boolean; p_user: string }
        Returns: undefined
      }
      set_group_membership: {
        Args: { p_group: string; p_join: boolean }
        Returns: undefined
      }
      set_job_status: {
        Args: {
          p_job: string
          p_status: Database["public"]["Enums"]["job_status"]
        }
        Returns: undefined
      }
      set_payments_live: { Args: { p_live: boolean }; Returns: undefined }
      skill_search_text: {
        Args: { p_aliases: string[]; p_name: Json }
        Returns: string
      }
      slugify: { Args: { p: string }; Returns: string }
      start_application_thread: { Args: { p_app: string }; Returns: string }
      start_direct: { Args: { p_user: string }; Returns: string }
      storage_course_id: { Args: { p_name: string }; Returns: string }
      storage_org_id: { Args: { p_name: string }; Returns: string }
      submit_assignment: {
        Args: { p_assignment: string; p_body: string; p_file_path?: string }
        Returns: string
      }
      submit_course_for_review: {
        Args: { p_course: string }
        Returns: undefined
      }
      submit_gig_quote: {
        Args: {
          p_days: number
          p_milestones: Json
          p_note: string
          p_quote: string
        }
        Returns: undefined
      }
      submit_job: {
        Args: { p_job: string }
        Returns: Database["public"]["Enums"]["job_status"]
      }
      submit_quiz_attempt: {
        Args: { p_answers: Json; p_quiz: string }
        Returns: Json
      }
      submit_verification_request: {
        Args: { p_documents: string[]; p_org: string }
        Returns: string
      }
      to_e164: { Args: { p: string }; Returns: string }
      toggle_like: { Args: { p_post: string }; Returns: boolean }
      track_event: {
        Args: { p_event: string; p_props?: Json; p_user: string }
        Returns: undefined
      }
      track_view: {
        Args: { p_event: string; p_props?: Json }
        Returns: undefined
      }
      unbalanced_orders: {
        Args: Record<PropertyKey, never>
        Returns: {
          credits: number
          debits: number
          order_id: string
        }[]
      }
      unread_message_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      unused_message_files: { Args: { p_limit?: number }; Returns: string[] }
      unused_post_photos: { Args: { p_limit?: number }; Returns: string[] }
      unused_uploads: {
        Args: { p_bucket: string; p_limit?: number }
        Returns: string[]
      }
      update_event: {
        Args: {
          p_capacity: number
          p_description: string
          p_ends: string
          p_event: string
          p_location: string
          p_mode: string
          p_starts: string
          p_title: string
          p_url: string
        }
        Returns: undefined
      }
      update_group: {
        Args: { p_description: string; p_group: string; p_name: string }
        Returns: undefined
      }
      update_post: {
        Args: { p_body: string; p_photos?: Json; p_post: string }
        Returns: string[]
      }
      update_session: {
        Args: { p_action: string; p_session: string }
        Returns: undefined
      }
      verify_credential: {
        Args: { p_code: string }
        Returns: {
          expires_at: string
          holder_name: string
          issued_at: string
          issuer_name: string
          key_id: string
          payload: Json
          revoked_reason: string
          signature: string
          status: Database["public"]["Enums"]["credential_status"]
          title: Json
          type: string
          verification_code: string
        }[]
      }
      withdraw_application: { Args: { p_app: string }; Returns: undefined }
      worker_rating: { Args: { p_user: string }; Returns: Json }
      write_audit_log: {
        Args: {
          p_action: string
          p_after: Json
          p_before: Json
          p_target_id: string
          p_target_type: string
        }
        Returns: undefined
      }
      write_recommendation: {
        Args: { p_body: string; p_recipient: string; p_relationship: string }
        Returns: undefined
      }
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
