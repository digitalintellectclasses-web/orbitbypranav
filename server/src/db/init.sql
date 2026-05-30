CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  email VARCHAR(255),
  role VARCHAR(100) DEFAULT 'field',
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shifts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'ended', 'paused')),
  started_at TIMESTAMPTZ DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  device_info JSONB DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS locations (
  id BIGSERIAL PRIMARY KEY,
  shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  speed DOUBLE PRECISION DEFAULT 0,
  heading DOUBLE PRECISION DEFAULT 0,
  accuracy DOUBLE PRECISION DEFAULT 0,
  altitude DOUBLE PRECISION DEFAULT 0,
  battery_level DOUBLE PRECISION,
  is_charging BOOLEAN,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_locations_staff_time ON locations(staff_id, recorded_at DESC);
CREATE INDEX idx_locations_shift ON locations(shift_id);
CREATE INDEX idx_shifts_staff_active ON shifts(staff_id, status) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS geofences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  radius_meters DOUBLE PRECISION DEFAULT 100,
  type VARCHAR(20) DEFAULT 'zone' CHECK (type IN ('zone', 'restricted', 'safe_zone')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS geofence_events (
  id BIGSERIAL PRIMARY KEY,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  geofence_id UUID REFERENCES geofences(id) ON DELETE CASCADE,
  event_type VARCHAR(10) CHECK (event_type IN ('enter', 'exit')),
  occurred_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sos_alerts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  message TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shift_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  shift_id UUID REFERENCES shifts(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE,
  total_distance_km DOUBLE PRECISION DEFAULT 0,
  total_idle_minutes DOUBLE PRECISION DEFAULT 0,
  total_active_minutes DOUBLE PRECISION DEFAULT 0,
  stay_events JSONB DEFAULT '[]',
  report_pdf_url TEXT,
  generated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO staff (name, phone, email, role) VALUES
  ('Alex Rivera', '+1234567890', 'alex@orbit.app', 'field'),
  ('Jordan Chen', '+1234567891', 'jordan@orbit.app', 'field'),
  ('Sam Williams', '+1234567892', 'sam@orbit.app', 'field'),
  ('Taylor Brooks', '+1234567893', 'taylor@orbit.app', 'field'),
  ('Casey Morgan', '+1234567894', 'casey@orbit.app', 'field')
ON CONFLICT DO NOTHING;
