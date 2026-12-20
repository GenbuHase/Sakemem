import type { SupabaseClient } from "@supabase/supabase-js";
import type { Profile, PublicProfile } from "@/lib/profiles/types";
import type { SharedRecord } from "@/lib/sharing/mask-record";
import type {
  FlavorMetrics,
  RecordCategory,
  RecordVisibility,
  SakememRecord,
} from "@/lib/types/record";

type RecordInsertRow = {
  id?: string;
  user_id: string;
  pair_id?: string | null;
  created_at?: string;
  date: string;
  category: RecordCategory;
  name: string;
  producer?: string | null;
  style?: string | null;
  sub_info?: string | null;
  place?: string | null;
  rating?: number | null;
  flavor_metrics?: FlavorMetrics;
  comment?: string | null;
  visibility?: RecordVisibility;
  hide_place_when_shared?: boolean;
  image_path?: string | null;
};

type RecordUpdateRow = Partial<RecordInsertRow>;

type ProfileInsertRow = {
  id: string;
  username: string;
  display_name: string;
  avatar_url?: string | null;
  bio?: string | null;
  created_at?: string;
  updated_at?: string;
};

type ProfileUpdateRow = Partial<ProfileInsertRow>;

type SharedPairRecordRow = Omit<
  SharedRecord,
  "profile_username" | "profile_display_name" | "profile_bio" | "profile_avatar_url"
>;

type PublicProfileRecordRow = Omit<SakememRecord, "user_id">;

export type Database = {
  public: {
    Tables: {
      records: {
        Row: SakememRecord;
        Insert: RecordInsertRow;
        Update: RecordUpdateRow;
        Relationships: [];
      };
      profiles: {
        Row: Profile;
        Insert: ProfileInsertRow;
        Update: ProfileUpdateRow;
        Relationships: [];
      };
      avatar_folders: {
        Row: {
          user_id: string;
          folder_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          folder_id?: string;
          created_at?: string;
        };
        Update: {
          folder_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_shared_record: {
        Args: {
          p_username: string;
          p_record_id: string;
        };
        Returns: SharedRecord[];
      };
      get_shared_pair_records: {
        Args: {
          p_username: string;
          p_pair_id: string;
          p_exclude_id: string;
        };
        Returns: SharedPairRecordRow[];
      };
      get_public_profile: {
        Args: {
          p_username: string;
        };
        Returns: PublicProfile[];
      };
      get_public_profile_records: {
        Args: {
          p_username: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: PublicProfileRecordRow[];
      };
      get_public_profile_records_count: {
        Args: {
          p_username: string;
        };
        Returns: number;
      };
      check_username_available: {
        Args: {
          p_username: string;
        };
        Returns: boolean;
      };
      link_record_pair: {
        Args: {
          p_record_id: string;
          p_partner_id: string;
        };
        Returns: SakememRecord[];
      };
      unlink_record_pair: {
        Args: {
          p_record_id: string;
        };
        Returns: SakememRecord[];
      };
      delete_record_with_pair_cleanup: {
        Args: {
          p_record_id: string;
        };
        Returns: SakememRecord[];
      };
      get_own_record_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          total: number;
          drinkCount: number;
          foodCount: number;
          pairedSessionCount: number;
          categoryStats: {
            category: RecordCategory;
            count: number;
            avgRating: number | null;
          }[];
        };
      };
      delete_own_account: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      get_or_create_avatar_folder: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      search_own_records: {
        Args: {
          p_query?: string | null;
          p_kind?: string | null;
          p_category?: string | null;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: SakememRecord[];
      };
      search_own_records_count: {
        Args: {
          p_query?: string | null;
          p_kind?: string | null;
          p_category?: string | null;
        };
        Returns: number;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type AppSupabaseClient = SupabaseClient<Database>;
