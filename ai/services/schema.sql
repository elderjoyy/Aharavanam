-- Apply ONLY to the isolated aharavanam-ai-dev D1 database.
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS service_projects (
 id TEXT PRIMARY KEY,
 customer_name TEXT NOT NULL,
 phone TEXT NOT NULL,
 email TEXT,
 service_type TEXT NOT NULL CHECK(service_type IN ('land_planner','food_forest','farm_monitoring')),
 project_name TEXT NOT NULL,
 location TEXT,
 area_value TEXT,
 area_unit TEXT,
 goals TEXT,
 site_conditions TEXT,
 budget_range TEXT,
 planning_horizon TEXT,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','intake_complete','in_review','report_draft','reviewed','active','completed','on_hold')),
 owner_notes TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_service_projects_type ON service_projects(service_type);
CREATE INDEX IF NOT EXISTS idx_service_projects_status ON service_projects(status);
CREATE INDEX IF NOT EXISTS idx_service_projects_created ON service_projects(created_at DESC);
CREATE TABLE IF NOT EXISTS monitoring_entries (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL,
 entry_date TEXT NOT NULL,
 observation_type TEXT NOT NULL DEFAULT 'general',
 observations TEXT NOT NULL,
 work_completed TEXT,
 concerns TEXT,
 next_actions TEXT,
 photo_reference TEXT,
 owner_review TEXT,
 created_at TEXT NOT NULL,
 FOREIGN KEY(project_id) REFERENCES service_projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_monitoring_project_date ON monitoring_entries(project_id,entry_date DESC);
CREATE TABLE IF NOT EXISTS service_reports (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL,
 report_type TEXT NOT NULL,
 report_title TEXT NOT NULL,
 report_content TEXT NOT NULL,
 report_status TEXT NOT NULL DEFAULT 'draft' CHECK(report_status IN ('draft','owner_review','approved','delivered')),
 source_notes TEXT,
 limitations TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 FOREIGN KEY(project_id) REFERENCES service_projects(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_reports_project ON service_reports(project_id,created_at DESC);
