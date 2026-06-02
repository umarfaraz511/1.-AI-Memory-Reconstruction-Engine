export interface User {
  id: number
  email: string
  full_name: string
  role: 'admin' | 'analyst' | 'viewer'
  is_active: boolean
  avatar_url?: string
  created_at: string
  last_login?: string
}

export interface AuthState {
  user: User | null
  access_token: string | null
  refresh_token: string | null
  isAuthenticated: boolean
}

export interface Dataset {
  id: number
  name: string
  description?: string
  file_name: string
  file_size: number
  row_count: number
  column_count: number
  missing_count: number
  missing_percentage: number
  column_info?: Record<string, ColumnInfo>
  stats_summary?: StatsSummary
  owner_id: number
  created_at: string
}

export interface ColumnInfo {
  dtype: string
  missing: number
  missing_pct: number
  unique: number
  mean?: number
  std?: number
  min?: number
  max?: number
  median?: number
  top_values?: Record<string, number>
}

export interface StatsSummary {
  shape: [number, number]
  total_cells: number
  missing_cells: number
  missing_percentage: number
  complete_rows: number
  duplicate_rows: number
  numeric_cols: number
  categorical_cols: number
  columns_with_missing: string[]
  missing_per_column: Record<string, number>
  missing_pattern_sample?: number[][]
}

export interface ReconstructionJob {
  id: number
  name: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  method: string
  config?: Record<string, unknown>
  result_summary?: { cells_reconstructed: number; avg_quality_score: number; reconstruction_rate: number }
  metrics?: JobMetrics
  ai_insights?: string
  error_message?: string
  progress: number
  duration_seconds?: number
  dataset_id: number
  owner_id: number
  created_at: string
  completed_at?: string
}

export interface JobMetrics {
  cells_before: number
  cells_after: number
  cells_reconstructed: number
  reconstruction_rate: number
  avg_quality_score: number
  duration_seconds: number
  column_metrics: Record<string, ColumnMetric>
  method_used: string
}

export interface ColumnMetric {
  missing_before: number
  missing_after: number
  reconstructed: number
  quality_score: number
}

export interface ReconstructionMethod {
  id: string
  name: string
  description: string
  category: string
  supports_numerical: boolean
  supports_categorical: boolean
  estimated_time: string
  accuracy_range: string
}

export interface DashboardStats {
  total_datasets: number
  total_jobs: number
  completed_jobs: number
  failed_jobs: number
  total_cells_reconstructed: number
  avg_accuracy: number
  datasets_this_week: number
  jobs_this_week: number
}
