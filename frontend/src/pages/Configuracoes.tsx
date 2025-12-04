import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Upload, Plus, X, Save, Building2, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { fetchFazendas, createFazenda, updateFazenda, FazendaItem } from "@/lib/api";

interface Fazenda {
  id: string;
  nome: string;
  logoUrl: string | null;
  endereco: string | null;
  cidade: string | null;
  estado: string | null;
  telefone: string | null;
  email: string | null;
}

interface ConfiguracaoRelatorio {
  id: string;
  fazenda_id: string | null;
  incluir_logo: boolean;
  incluir_rodape_customizado: boolean;
  texto_rodape: string | null;
  campos_adicionais: Array<{ label: string; valor: string }>;
}

const Configuracoes = () => {
  const { user, signOut } = useAuth();
  const [fazendas, setFazendas] = useState<Fazenda[]>([]);
  const [fazendaSelecionada, setFazendaSelecionada] = useState<Fazenda | null>(null);
  const [config, setConfig] = useState<ConfiguracaoRelatorio | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [novaFazenda, setNovaFazenda] = useState({
    nome: "",
    endereco: "",
    cidade: "",
    estado: "",
    telefone: "",
    email: "",
  });

  const [novoCampo, setNovoCampo] = useState({ label: "", valor: "" });

  useEffect(() => {
    carregarDados();
  }, [user]);

  const carregarDados = async () => {
    if (!user) return;

    try {
      // Carregar fazendas do backend API
      const { data: fazendasData } = await fetchFazendas();
      
      // Map backend response to frontend format
      const fazendas: Fazenda[] = fazendasData.map((f: FazendaItem) => ({
        id: f.id,
        nome: f.nome,
        logoUrl: f.logoUrl || null,
        endereco: f.endereco || null,
        cidade: f.cidade || null,
        estado: f.estado || null,
        telefone: f.telefone || null,
        email: f.email || null,
      }));
      
      setFazendas(fazendas);

      if (fazendas.length > 0) {
        setFazendaSelecionada(fazendas[0]);
      }

      // Carregar configuração do Supabase por user_id apenas (sem fazenda_id pois fazendas estão no MySQL)
      const { data: configData, error: configError } = await supabase
        .from("configuracoes_relatorio")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (configError && configError.code !== "PGRST116") {
        console.error("Erro ao carregar configuração:", configError);
      }

      if (configData) {
        setConfig({
          ...configData,
          campos_adicionais: (configData.campos_adicionais as Array<{ label: string; valor: string }>) || [],
        });
      } else {
        // Criar configuração padrão (sem fazenda_id para evitar conflito de foreign key)
        try {
          const { data: novaConfig, error: criarError } = await supabase
            .from("configuracoes_relatorio")
            .insert({
              user_id: user.id,
              fazenda_id: null, // Não usar fazenda_id pois fazendas estão no MySQL
              incluir_logo: true,
              incluir_rodape_customizado: false,
              campos_adicionais: [],
            })
            .select()
            .single();

          if (criarError) {
            console.error("Erro ao criar configuração:", criarError);
            setConfig({
              id: "",
              fazenda_id: null,
              incluir_logo: true,
              incluir_rodape_customizado: false,
              texto_rodape: null,
              campos_adicionais: [],
            });
          } else if (novaConfig) {
            setConfig({
              ...novaConfig,
              campos_adicionais: (novaConfig.campos_adicionais as Array<{ label: string; valor: string }>) || [],
            });
          }
        } catch (insertError: any) {
          console.error("Erro ao inserir configuração:", insertError);
          setConfig({
            id: "",
            fazenda_id: null,
            incluir_logo: true,
            incluir_rodape_customizado: false,
            texto_rodape: null,
            campos_adicionais: [],
          });
        }
      }
    } catch (error: any) {
      console.error("Erro ao carregar dados:", error);
      toast({
        title: "Erro",
        description: "Não foi possível carregar as configurações.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUploadLogo = async (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || !event.target.files[0] || !fazendaSelecionada || !user) return;

    const file = event.target.files[0];
    const fileExt = file.name.split(".").pop();
    const fileName = `${user.id}/${Date.now()}.${fileExt}`;

    setUploading(true);

    try {
      // Upload para storage do Supabase
      const { error: uploadError } = await supabase.storage
        .from("fazenda-logos")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      // Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from("fazenda-logos")
        .getPublicUrl(fileName);

      // Atualizar fazenda via backend API
      await updateFazenda(fazendaSelecionada.id, { logoUrl: publicUrl });

      setFazendaSelecionada({ ...fazendaSelecionada, logoUrl: publicUrl });
      
      // Update fazenda in the list too
      setFazendas(fazendas.map(f => 
        f.id === fazendaSelecionada.id ? { ...f, logoUrl: publicUrl } : f
      ));

      toast({
        title: "Logo atualizado!",
        description: "O logo da fazenda foi atualizado com sucesso.",
      });
    } catch (error: any) {
      console.error("Erro ao fazer upload:", error);
      toast({
        title: "Erro no upload",
        description: error.message || "Não foi possível fazer upload do logo.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const [creatingFazenda, setCreatingFazenda] = useState(false);

  const handleCriarFazenda = async () => {
    if (!user || !novaFazenda.nome) {
      toast({
        title: "Nome obrigatório",
        description: "Informe o nome da fazenda.",
        variant: "destructive",
      });
      return;
    }

    setCreatingFazenda(true);
    try {
      const { data } = await createFazenda({
        nome: novaFazenda.nome,
        endereco: novaFazenda.endereco || undefined,
        cidade: novaFazenda.cidade || undefined,
        estado: novaFazenda.estado || undefined,
        telefone: novaFazenda.telefone || undefined,
        email: novaFazenda.email || undefined,
      });

      const newFazenda: Fazenda = {
        id: data.id,
        nome: data.nome,
        logoUrl: data.logoUrl || null,
        endereco: data.endereco || null,
        cidade: data.cidade || null,
        estado: data.estado || null,
        telefone: data.telefone || null,
        email: data.email || null,
      };

      setFazendas([newFazenda, ...fazendas]);
      setFazendaSelecionada(newFazenda);
      setNovaFazenda({
        nome: "",
        endereco: "",
        cidade: "",
        estado: "",
        telefone: "",
        email: "",
      });

      toast({
        title: "Fazenda criada!",
        description: "A fazenda foi cadastrada com sucesso.",
      });
    } catch (error: any) {
      console.error("Erro ao criar fazenda:", error);
      toast({
        title: "Erro",
        description: error.message || "Não foi possível criar a fazenda.",
        variant: "destructive",
      });
    } finally {
      setCreatingFazenda(false);
    }
  };

  const handleSalvarConfig = async () => {
    if (!config || !user) return;

    try {
      // Se não tem ID, criar nova configuração
      if (!config.id) {
        const { data: novaConfig, error: criarError } = await supabase
          .from("configuracoes_relatorio")
          .insert({
            user_id: user.id,
            fazenda_id: null, // Não usar fazenda_id pois fazendas estão no MySQL
            incluir_logo: config.incluir_logo,
            incluir_rodape_customizado: config.incluir_rodape_customizado,
            texto_rodape: config.texto_rodape,
            campos_adicionais: config.campos_adicionais,
          })
          .select()
          .single();

        if (criarError) throw criarError;
        
        if (novaConfig) {
          setConfig({
            ...novaConfig,
            campos_adicionais: (novaConfig.campos_adicionais as Array<{ label: string; valor: string }>) || [],
          });
        }
      } else {
        // Atualizar configuração existente
        const { error } = await supabase
          .from("configuracoes_relatorio")
          .update({
            incluir_logo: config.incluir_logo,
            incluir_rodape_customizado: config.incluir_rodape_customizado,
            texto_rodape: config.texto_rodape,
            campos_adicionais: config.campos_adicionais,
          })
          .eq("id", config.id);

        if (error) throw error;
      }

      toast({
        title: "Configurações salvas!",
        description: "As configurações do relatório foram atualizadas.",
      });
    } catch (error: any) {
      console.error("Erro ao salvar configurações:", error);
      toast({
        title: "Erro",
        description: error.message || "Não foi possível salvar as configurações.",
        variant: "destructive",
      });
    }
  };

  const handleAdicionarCampo = () => {
    if (!novoCampo.label || !novoCampo.valor || !config) return;

    setConfig({
      ...config,
      campos_adicionais: [...config.campos_adicionais, { ...novoCampo }],
    });
    setNovoCampo({ label: "", valor: "" });
  };

  const handleRemoverCampo = (index: number) => {
    if (!config) return;
    const novosCampos = config.campos_adicionais.filter((_, i) => i !== index);
    setConfig({ ...config, campos_adicionais: novosCampos });
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">Carregando...</div>;
  }

  return (
    <div className="min-h-screen p-6">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link to="/ensaios">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar
              </Link>
            </Button>
            <div className="flex items-center gap-2">
              <Building2 className="w-8 h-8 text-primary" />
              <h1 className="text-3xl font-bold">Configurações</h1>
            </div>
          </div>
          <Button onClick={signOut} variant="outline">
            Sair
          </Button>
        </div>

        <Tabs defaultValue="fazendas" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="fazendas">Fazendas</TabsTrigger>
            <TabsTrigger value="relatorio">Relatório PDF</TabsTrigger>
          </TabsList>

          <TabsContent value="fazendas" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Nova Fazenda</CardTitle>
                <CardDescription>Cadastre uma nova fazenda para usar nos relatórios</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="nome">Nome da Fazenda *</Label>
                    <Input
                      id="nome"
                      value={novaFazenda.nome}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, nome: e.target.value })}
                      placeholder="Ex: Fazenda Santa Rita"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={novaFazenda.email}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, email: e.target.value })}
                      placeholder="contato@fazenda.com"
                    />
                  </div>
                  <div>
                    <Label htmlFor="telefone">Telefone</Label>
                    <Input
                      id="telefone"
                      value={novaFazenda.telefone}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, telefone: e.target.value })}
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div>
                    <Label htmlFor="endereco">Endereço</Label>
                    <Input
                      id="endereco"
                      value={novaFazenda.endereco}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, endereco: e.target.value })}
                      placeholder="Rodovia, km, etc"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cidade">Cidade</Label>
                    <Input
                      id="cidade"
                      value={novaFazenda.cidade}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, cidade: e.target.value })}
                      placeholder="Nome da cidade"
                    />
                  </div>
                  <div>
                    <Label htmlFor="estado">Estado</Label>
                    <Input
                      id="estado"
                      value={novaFazenda.estado}
                      onChange={(e) => setNovaFazenda({ ...novaFazenda, estado: e.target.value })}
                      placeholder="UF"
                      maxLength={2}
                    />
                  </div>
                </div>
                <Button onClick={handleCriarFazenda} disabled={creatingFazenda}>
                  {creatingFazenda ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 mr-2" />
                  )}
                  {creatingFazenda ? "Criando..." : "Criar Fazenda"}
                </Button>
              </CardContent>
            </Card>

            {fazendaSelecionada && (
              <Card>
                <CardHeader>
                  <CardTitle>Logo da Fazenda</CardTitle>
                  <CardDescription>
                    {fazendaSelecionada.nome}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {fazendaSelecionada.logoUrl && (
                    <div className="flex justify-center p-4 border rounded-lg bg-muted/30">
                      <img
                        src={fazendaSelecionada.logoUrl}
                        alt="Logo da fazenda"
                        className="max-h-32 object-contain"
                      />
                    </div>
                  )}
                  <div>
                    <Label htmlFor="logo">Upload de Logo</Label>
                    <Input
                      id="logo"
                      type="file"
                      accept="image/*"
                      onChange={handleUploadLogo}
                      disabled={uploading}
                    />
                    <p className="text-sm text-muted-foreground mt-2">
                      Formatos: JPG, PNG, SVG. Tamanho máximo: 2MB
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="relatorio" className="space-y-6 mt-6">
            {config ? (
              <>
                <Card>
                  <CardHeader>
                    <CardTitle>Opções do Relatório</CardTitle>
                    <CardDescription>Personalize a aparência dos relatórios em PDF</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Incluir Logo da Fazenda</Label>
                        <p className="text-sm text-muted-foreground">
                          Exibir o logo no cabeçalho do relatório
                        </p>
                      </div>
                      <Switch
                        checked={config.incluir_logo}
                        onCheckedChange={(checked) =>
                          setConfig({ ...config, incluir_logo: checked })
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <Label>Rodapé Customizado</Label>
                        <p className="text-sm text-muted-foreground">
                          Adicionar texto personalizado no rodapé
                        </p>
                      </div>
                      <Switch
                        checked={config.incluir_rodape_customizado}
                        onCheckedChange={(checked) =>
                          setConfig({ ...config, incluir_rodape_customizado: checked })
                        }
                      />
                    </div>

                    {config.incluir_rodape_customizado && (
                      <div>
                        <Label htmlFor="rodape">Texto do Rodapé</Label>
                        <Textarea
                          id="rodape"
                          value={config.texto_rodape || ""}
                          onChange={(e) =>
                            setConfig({ ...config, texto_rodape: e.target.value })
                          }
                          placeholder="Ex: Fazenda certificada orgânica | CNPJ: 00.000.000/0001-00"
                          rows={3}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Campos Adicionais</CardTitle>
                    <CardDescription>
                      Adicione informações extras que serão exibidas no relatório
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="campoLabel">Nome do Campo</Label>
                        <Input
                          id="campoLabel"
                          value={novoCampo.label}
                          onChange={(e) =>
                            setNovoCampo({ ...novoCampo, label: e.target.value })
                          }
                          placeholder="Ex: Técnico Responsável"
                        />
                      </div>
                      <div>
                        <Label htmlFor="campoValor">Valor</Label>
                        <Input
                          id="campoValor"
                          value={novoCampo.valor}
                          onChange={(e) =>
                            setNovoCampo({ ...novoCampo, valor: e.target.value })
                          }
                          placeholder="Ex: Dr. João Silva - CREA 12345"
                        />
                      </div>
                    </div>
                    <Button onClick={handleAdicionarCampo} variant="outline">
                      <Plus className="w-4 h-4 mr-2" />
                      Adicionar Campo
                    </Button>

                    {config.campos_adicionais.length > 0 && (
                      <div className="space-y-2 mt-4">
                        <Label>Campos Cadastrados</Label>
                        {config.campos_adicionais.map((campo, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 border rounded-lg"
                          >
                            <div>
                              <p className="font-medium">{campo.label}</p>
                              <p className="text-sm text-muted-foreground">{campo.valor}</p>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleRemoverCampo(index)}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Button onClick={handleSalvarConfig} className="w-full">
                  <Save className="w-4 h-4 mr-2" />
                  Salvar Configurações
                </Button>
              </>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <Loader2 className="w-16 h-16 mx-auto text-muted-foreground mb-4 animate-spin" />
                  <h3 className="text-xl font-semibold mb-2">Carregando configurações...</h3>
                  <p className="text-muted-foreground mb-4">
                    Aguarde enquanto carregamos suas configurações de relatório.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Configuracoes;
