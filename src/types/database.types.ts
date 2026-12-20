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
          enrollment_count: number
          est_data_mb: number
          est_minutes: number
          id: string
          instructor_id: string
          instructor_name: string | null
          language: string
          level: string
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
          enrollment_count?: number
          est_data_mb?: number
          est_minutes?: number
          id?: string
          instructor_id: string
          instructor_name?: string | null
          language?: string
          level?: string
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
          enrollment_count?: number
          est_data_mb?: number
          est_minutes?: number
          id?: string
          instructor_id?: string
          instructor_name?: string | null
          language?: string
          level?: string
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
          goals: string[]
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
          profile_completeness: Json | null
        }
        ComputedFields: "profile_completeness"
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
          goals?: string[]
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
          goals?: string[]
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
      accept_cohort_invite: { Args: { p_token: string }; Returns: string }
      accept_org_invite: { Args: { p_token: string }; Returns: string }
      archive_course: { Args: { p_course: string }; Returns: undefined }
      assignment_course: { Args: { p_assignment: string }; Returns: string }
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
      endorse_skill: {
        Args: { p_comment?: string; p_skill: string; p_user: string }
        Returns: undefined
      }
      enroll_in_course: { Args: { p_course: string }; Returns: string }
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
      get_public_profile: { Args: { p_handle: string }; Returns: Json }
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
      immutable_unaccent: { Args: { p: string }; Returns: string }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_course_staff: { Args: { p_course: string }; Returns: boolean }
      is_enrolled: { Args: { p_course: string }; Returns: boolean }
      is_org_member: { Args: { p_org: string }; Returns: boolean }
      is_platform: {
        Args: { role_name: Database["public"]["Enums"]["platform_role"] }
        Returns: boolean
      }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      lesson_course: { Args: { p_lesson: string }; Returns: string }
      lesson_visible: { Args: { p_lesson: string }; Returns: boolean }
      mark_lesson_done: {
        Args: { p_lesson: string; p_user: string }
        Returns: Json
      }
      module_course: { Args: { p_module: string }; Returns: string }
      my_profile_completeness: {
        Args: Record<PropertyKey, never>
        Returns: Json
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
      portfolio_paths_ok: {
        Args: { p_paths: string[]; p_user: string }
        Returns: boolean
      }
      profile_completeness: {
        Args: {
          p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      purge_deleted_accounts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      question_course: { Args: { p_question: string }; Returns: string }
      quiz_course: { Args: { p_quiz: string }; Returns: string }
      request_account_deletion: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      restore_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      review_course: {
        Args: { p_approve: boolean; p_course: string; p_notes: string }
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
      save_lesson_position: {
        Args: { p_lesson: string; p_sec: number }
        Returns: undefined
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
          enrollment_count: number
          est_data_mb: number
          est_minutes: number
          id: string
          instructor_id: string
          instructor_name: string | null
          language: string
          level: string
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
      search_skills: {
        Args: { p_limit?: number; p_query: string }
        Returns: {
          category_id: string
          id: string
          name: Json
          slug: string
        }[]
      }
      skill_search_text: {
        Args: { p_aliases: string[]; p_name: Json }
        Returns: string
      }
      slugify: { Args: { p: string }; Returns: string }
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
      submit_quiz_attempt: {
        Args: { p_answers: Json; p_quiz: string }
        Returns: Json
      }
      submit_verification_request: {
        Args: { p_documents: string[]; p_org: string }
        Returns: string
      }
      to_e164: { Args: { p: string }; Returns: string }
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
