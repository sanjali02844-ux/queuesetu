export type CenterType = 'aadhaar' | 'rto' | 'tehsil' | 'hospital' | 'bank';

export type CenterStatus = 'Open' | 'Lunch Break' | 'Server Down' | 'Closed';

export interface CenterItem {
  id: number;
  name: string;
  type: CenterType;
  address: string;
  lat: number;
  lng: number;
  open_time: string;
  close_time: string;
  lunch_start: string;
  lunch_end: string;
  avg_service_min: number;
  est_wait: number;
  status: CenterStatus;
  confidence: number;
  report_count_30m: number;
  updated_at: string;
  distance_m?: number;
  distance_km?: number;
  travel_min?: number;
}

export interface HourlyStat {
  hour: number;
  avg_wait: number;
  samples: number;
}

export interface BestHour {
  hour: number;
  avg_wait: number;
}

export interface CenterDetailResponse {
  center: CenterItem;
  hourly_stats: HourlyStat[];
  best_hours: BestHour[];
  alternatives: CenterItem[];
}

export interface RecommendationItem extends CenterItem {
  distance_km: number;
  travel_min: number;
  server_down_penalty: number;
  lunch_penalty: number;
  score: number;
  reason: string;
}

export interface SimEvent {
  id: number;
  type: string;
  center_id: number | null;
  center_name: string | null;
  payload: {
    summary?: string;
    reason?: string;
    distance_m?: number;
    wait_minutes?: number;
    device?: string;
    trust_score?: number;
    est_wait?: number;
    status?: string;
    rejected?: number;
    flagged?: number;
    shadow_ignored?: number;
    final_trust?: number;
  };
  created_at: string;
}

export type TabKey = 'map' | 'recommend' | 'demo';
