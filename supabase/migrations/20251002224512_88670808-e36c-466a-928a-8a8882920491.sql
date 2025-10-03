-- Create enum for property types
CREATE TYPE public.property_type AS ENUM ('APARTMENT', 'LOCAL', 'PARKING_LOT');

-- Create owners table
CREATE TABLE public.owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  identification VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone_number VARCHAR(50),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create admin values per year table
CREATE TABLE public.admin_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year INTEGER NOT NULL UNIQUE,
  monthly_value DECIMAL(12, 2) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create properties table (apartments, locals, parking lots)
CREATE TABLE public.properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.property_type NOT NULL,
  name VARCHAR(255) NOT NULL,
  owner_id UUID REFERENCES public.owners(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create causaciones (monthly admin charges) table
CREATE TABLE public.causaciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE NOT NULL,
  month INTEGER NOT NULL CHECK (month >= 1 AND month <= 12),
  year INTEGER NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  status VARCHAR(50) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'OVERDUE')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(property_id, month, year)
);

-- Create payments table
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID REFERENCES public.properties(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  payment_date TIMESTAMP WITH TIME ZONE DEFAULT now(),
  months_paid JSONB NOT NULL,
  document_url TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.causaciones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

-- Create policies (authenticated users can read all data for now)
CREATE POLICY "Allow authenticated users to read owners"
  ON public.owners FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to manage owners"
  ON public.owners FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to read admin values"
  ON public.admin_values FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to manage admin values"
  ON public.admin_values FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to read properties"
  ON public.properties FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to manage properties"
  ON public.properties FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to read causaciones"
  ON public.causaciones FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to manage causaciones"
  ON public.causaciones FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to read payments"
  ON public.payments FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Allow authenticated users to manage payments"
  ON public.payments FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
CREATE TRIGGER update_owners_updated_at
  BEFORE UPDATE ON public.owners
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_admin_values_updated_at
  BEFORE UPDATE ON public.admin_values
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_causaciones_updated_at
  BEFORE UPDATE ON public.causaciones
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Insert demo data
-- Owner demo
INSERT INTO public.owners (identification, name, email, phone_number, notes)
VALUES 
  ('1234567890', 'Juan Pérez', 'juan.perez@email.com', '+57 300 123 4567', 'Propietario desde 2020'),
  ('0987654321', 'María García', 'maria.garcia@email.com', '+57 310 987 6543', 'Propietaria de dos locales');

-- Admin values demo
INSERT INTO public.admin_values (year, monthly_value)
VALUES 
  (2024, 65000.00),
  (2025, 70000.00),
  (2026, 75000.00);

-- Properties demo
INSERT INTO public.properties (type, name, owner_id)
SELECT 
  'APARTMENT'::public.property_type,
  'Apartamento 101',
  id
FROM public.owners 
WHERE identification = '1234567890'
LIMIT 1;

INSERT INTO public.properties (type, name, owner_id)
SELECT 
  'LOCAL'::public.property_type,
  'Local 1',
  id
FROM public.owners 
WHERE identification = '0987654321'
LIMIT 1;

INSERT INTO public.properties (type, name, owner_id)
SELECT 
  'PARKING_LOT'::public.property_type,
  'Parqueadero 5',
  id
FROM public.owners 
WHERE identification = '1234567890'
LIMIT 1;