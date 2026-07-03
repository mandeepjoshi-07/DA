-- Add coordinate fields to projects table
-- This migration adds latitude, longitude, and locationRadius fields to the projects table

ALTER TABLE projects 
ADD COLUMN latitude DECIMAL(10, 8) NULL,
ADD COLUMN longitude DECIMAL(11, 8) NULL,
ADD COLUMN locationRadius INT NULL DEFAULT 100;

-- Add indexes for better performance on coordinate queries
CREATE INDEX idx_projects_coordinates ON projects(latitude, longitude);
CREATE INDEX idx_projects_location_radius ON projects(locationRadius);

-- Update existing projects with default radius if not set
UPDATE projects 
SET locationRadius = 100 
WHERE locationRadius IS NULL;
