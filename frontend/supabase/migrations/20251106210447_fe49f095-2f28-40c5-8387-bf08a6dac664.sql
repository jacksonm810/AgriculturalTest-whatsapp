-- Criar tabela de fazendas
CREATE TABLE public.fazendas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  nome TEXT NOT NULL,
  logo_url TEXT,
  endereco TEXT,
  cidade TEXT,
  estado TEXT,
  telefone TEXT,
  email TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('America/Sao_Paulo', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('America/Sao_Paulo', NOW())
);

-- Criar tabela de configurações de relatório
CREATE TABLE public.configuracoes_relatorio (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  fazenda_id UUID REFERENCES public.fazendas(id) ON DELETE CASCADE,
  incluir_logo BOOLEAN DEFAULT true,
  incluir_rodape_customizado BOOLEAN DEFAULT false,
  texto_rodape TEXT,
  campos_adicionais JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('America/Sao_Paulo', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('America/Sao_Paulo', NOW())
);

-- Enable RLS
ALTER TABLE public.fazendas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.configuracoes_relatorio ENABLE ROW LEVEL SECURITY;

-- Políticas para fazendas
CREATE POLICY "Usuários podem ver suas próprias fazendas"
  ON public.fazendas FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar suas próprias fazendas"
  ON public.fazendas FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias fazendas"
  ON public.fazendas FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar suas próprias fazendas"
  ON public.fazendas FOR DELETE
  USING (auth.uid() = user_id);

-- Políticas para configurações de relatório
CREATE POLICY "Usuários podem ver suas próprias configurações"
  ON public.configuracoes_relatorio FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem criar suas próprias configurações"
  ON public.configuracoes_relatorio FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuários podem atualizar suas próprias configurações"
  ON public.configuracoes_relatorio FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Usuários podem deletar suas próprias configurações"
  ON public.configuracoes_relatorio FOR DELETE
  USING (auth.uid() = user_id);

-- Trigger para atualizar updated_at
CREATE TRIGGER update_fazendas_updated_at
  BEFORE UPDATE ON public.fazendas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_configuracoes_relatorio_updated_at
  BEFORE UPDATE ON public.configuracoes_relatorio
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Criar bucket de storage para logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('fazenda-logos', 'fazenda-logos', true);

-- Políticas de storage para logos
CREATE POLICY "Logos são públicos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fazenda-logos');

CREATE POLICY "Usuários podem fazer upload de seus logos"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'fazenda-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Usuários podem atualizar seus logos"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'fazenda-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Usuários podem deletar seus logos"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'fazenda-logos' AND
    auth.uid()::text = (storage.foldername(name))[1]
  );