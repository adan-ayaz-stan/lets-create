// Shared database row types – mirrors the lc_* PostgreSQL tables.

export interface Project {
  id: string
  user_id: string
  name: string
  description: string
  created_at: string
  updated_at: string
}

export interface FileRow {
  id: string
  project_id: string
  file_path: string
  content: string
  created_at: string
  updated_at: string
}

export interface ChatSession {
  id: string
  project_id: string
  title: string
  created_at: string
  updated_at: string
}

export interface MessageRow {
  id: string
  project_id: string
  chat_session_id: string
  role: "user" | "assistant" | "system"
  content: string
  tool_calls: unknown | null
  tool_results: unknown | null
  created_at: string
}
