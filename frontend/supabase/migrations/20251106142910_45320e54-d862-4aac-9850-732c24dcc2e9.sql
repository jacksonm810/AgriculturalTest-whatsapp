-- Corrigir função update_updated_at_column para ter search_path definido
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE PLPGSQL
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = TIMEZONE('America/Sao_Paulo', NOW());
  RETURN NEW;
END;
$$;