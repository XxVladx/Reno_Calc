-- Reno Calc database schema
-- Target: MySQL 8.0+
-- Database design based on the uploaded Reno_Calc project.
-- IMPORTANT: Run this in a new database first. Back up existing data before migration.

CREATE DATABASE IF NOT EXISTS reno_calc
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE reno_calc;

-- A company owns its users, clients, projects, estimates, invoices and settings.
CREATE TABLE companies (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(32),
  address VARCHAR(500),
  country CHAR(2) NOT NULL DEFAULT 'CA',
  region VARCHAR(8),
  currency CHAR(3) NOT NULL DEFAULT 'CAD',
  logo_path VARCHAR(500),
  default_tax1_name VARCHAR(40),
  default_tax1_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  default_tax2_name VARCHAR(40),
  default_tax2_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  language CHAR(2) NOT NULL DEFAULT 'en',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE users (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('owner','admin','manager','estimator','accountant','viewer') NOT NULL DEFAULT 'owner',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_email (email),
  KEY idx_users_company (company_id),
  CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE clients (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  client_type ENUM('individual','business') NOT NULL DEFAULT 'individual',
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254),
  phone VARCHAR(32),
  billing_address VARCHAR(500),
  city VARCHAR(100),
  region VARCHAR(80),
  postal_code VARCHAR(20),
  country CHAR(2) DEFAULT 'CA',
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_clients_company_name (company_id, name),
  KEY idx_clients_email (company_id, email),
  CONSTRAINT fk_clients_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE projects (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  client_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NULL,
  project_name VARCHAR(180) NOT NULL,
  project_number VARCHAR(50),
  quote_number VARCHAR(50),
  status ENUM('draft','pending','approved','in_progress','on_hold','completed','cancelled')
    NOT NULL DEFAULT 'draft',
  project_address VARCHAR(500),
  client_contact_snapshot VARCHAR(500),
  estimate_date DATE,
  start_date DATE,
  expected_end_date DATE,
  completed_at DATETIME NULL,
  notes TEXT,
  payment_schedule TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at DATETIME NULL,
  currency CHAR(3) NOT NULL DEFAULT 'CAD',
  language CHAR(2) NOT NULL DEFAULT 'en',
  tax1_name VARCHAR(40),
  tax1_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  tax2_name VARCHAR(40),
  tax2_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  subtotal DECIMAL(13,2) NOT NULL DEFAULT 0,
  tax1_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  tax2_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  total DECIMAL(13,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_project_number (company_id, project_number),
  UNIQUE KEY uq_quote_number (company_id, quote_number),
  KEY idx_projects_company_status (company_id, status),
  KEY idx_projects_client (client_id),
  CONSTRAINT fk_projects_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_projects_client FOREIGN KEY (client_id) REFERENCES clients(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_projects_creator FOREIGN KEY (created_by) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

-- Each estimate row. material_cost and labor_cost are PRIVATE contractor fields.
-- Never return those columns from the client-facing estimate API.
CREATE TABLE project_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  description VARCHAR(500) NOT NULL,
  unit VARCHAR(40),
  quantity DECIMAL(13,3) NOT NULL DEFAULT 0,
  unit_price DECIMAL(13,2) NOT NULL DEFAULT 0,
  material_cost DECIMAL(13,2) NOT NULL DEFAULT 0,
  labor_cost DECIMAL(13,2) NOT NULL DEFAULT 0,
  line_subtotal DECIMAL(13,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_project_items_project (project_id, sort_order),
  CONSTRAINT fk_project_items_project FOREIGN KEY (project_id) REFERENCES projects(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE project_milestones (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT,
  status ENUM('not_started','in_progress','completed','blocked') NOT NULL DEFAULT 'not_started',
  due_date DATE NULL,
  completed_at DATETIME NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_milestones_project FOREIGN KEY (project_id) REFERENCES projects(id)
    ON DELETE CASCADE,
  KEY idx_milestones_project_due (project_id, due_date)
) ENGINE=InnoDB;

CREATE TABLE project_expenses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT UNSIGNED NOT NULL,
  recorded_by BIGINT UNSIGNED NULL,
  expense_date DATE NOT NULL,
  category ENUM('materials','labor','equipment','subcontractor','transport','permit','other')
    NOT NULL DEFAULT 'other',
  description VARCHAR(500) NOT NULL,
  vendor VARCHAR(180),
  amount DECIMAL(13,2) NOT NULL,
  tax_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  receipt_path VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_expenses_project FOREIGN KEY (project_id) REFERENCES projects(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_expenses_user FOREIGN KEY (recorded_by) REFERENCES users(id)
    ON DELETE SET NULL,
  KEY idx_expenses_project_date (project_id, expense_date)
) ENGINE=InnoDB;

CREATE TABLE invoices (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  client_id BIGINT UNSIGNED NULL,
  created_by BIGINT UNSIGNED NULL,
  invoice_number VARCHAR(50) NOT NULL,
  invoice_date DATE NOT NULL,
  due_date DATE NULL,
  status ENUM('draft','issued','partially_paid','paid','overdue','void')
    NOT NULL DEFAULT 'draft',
  currency CHAR(3) NOT NULL DEFAULT 'CAD',
  client_name_snapshot VARCHAR(160) NOT NULL,
  client_contact_snapshot VARCHAR(500),
  project_name_snapshot VARCHAR(180),
  notes TEXT,
  payment_schedule TEXT,
  subtotal DECIMAL(13,2) NOT NULL DEFAULT 0,
  tax1_name VARCHAR(40),
  tax1_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  tax1_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  tax2_name VARCHAR(40),
  tax2_rate DECIMAL(7,4) NOT NULL DEFAULT 0,
  tax2_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  total DECIMAL(13,2) NOT NULL DEFAULT 0,
  amount_paid DECIMAL(13,2) NOT NULL DEFAULT 0,
  balance_due DECIMAL(13,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_invoice_number (company_id, invoice_number),
  KEY idx_invoices_company_status_due (company_id, status, due_date),
  KEY idx_invoices_project (project_id),
  KEY idx_invoices_client (client_id),
  CONSTRAINT fk_invoices_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_invoices_project FOREIGN KEY (project_id) REFERENCES projects(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invoices_client FOREIGN KEY (client_id) REFERENCES clients(id)
    ON DELETE SET NULL,
  CONSTRAINT fk_invoices_creator FOREIGN KEY (created_by) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE invoice_items (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  description VARCHAR(500) NOT NULL,
  unit VARCHAR(40),
  quantity DECIMAL(13,3) NOT NULL DEFAULT 0,
  unit_price DECIMAL(13,2) NOT NULL DEFAULT 0,
  line_total DECIMAL(13,2) NOT NULL DEFAULT 0,
  KEY idx_invoice_items_invoice (invoice_id, sort_order),
  CONSTRAINT fk_invoice_items_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE payments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT UNSIGNED NOT NULL,
  recorded_by BIGINT UNSIGNED NULL,
  receipt_number VARCHAR(50) NOT NULL,
  payment_date DATE NOT NULL,
  amount DECIMAL(13,2) NOT NULL,
  method ENUM('bank_transfer','cash','card','cheque','other') NOT NULL DEFAULT 'other',
  reference VARCHAR(180),
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_receipt_number (receipt_number),
  KEY idx_payments_invoice_date (invoice_id, payment_date),
  CONSTRAINT fk_payments_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_payments_user FOREIGN KEY (recorded_by) REFERENCES users(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE company_settings (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  setting_key VARCHAR(100) NOT NULL,
  setting_value JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_company_setting (company_id, setting_key),
  CONSTRAINT fk_settings_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE file_attachments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  company_id BIGINT UNSIGNED NOT NULL,
  project_id BIGINT UNSIGNED NULL,
  client_id BIGINT UNSIGNED NULL,
  invoice_id BIGINT UNSIGNED NULL,
  uploaded_by BIGINT UNSIGNED NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(120),
  file_size BIGINT UNSIGNED,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_files_company FOREIGN KEY (company_id) REFERENCES companies(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_files_project FOREIGN KEY (project_id) REFERENCES projects(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_files_client FOREIGN KEY (client_id) REFERENCES clients(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_files_invoice FOREIGN KEY (invoice_id) REFERENCES invoices(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_files_user FOREIGN KEY (uploaded_by) REFERENCES users(id)
    ON DELETE SET NULL,
  KEY idx_files_company (company_id)
) ENGINE=InnoDB;

-- Suggested data model relationships:
-- companies 1--N users, clients, projects, invoices
-- clients 1--N projects and invoices
-- projects 1--N project_items, milestones, expenses
-- projects 1--N invoices (optional link)
-- invoices 1--N invoice_items and payments
-- A payment is a recorded payment entry, not a card-processing integration.
