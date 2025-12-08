import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { ArrowLeft, Plus, X, Save, Building2, Loader2, ImagePlus, Smartphone, CheckCircle, MessageSquare } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import { fetchFazendas, createFazenda, FazendaItem, fetchProfile, updateProfile, verifyPhone, fetchWhatsAppMessages, ProfileData, WhatsAppMessageItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";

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

  // Profile & WhatsApp state
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [telefoneInput, setTelefoneInput] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const [whatsappMessages, setWhatsappMessages] = useState<WhatsAppMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [novaFazenda, setNovaFazenda] = useState({
    nome: "",
    endereco: "",
    cidade: "",
    estado: "",
    telefone: "",
    email: "",
  });
  const [novaFazendaLogo, setNovaFazendaLogo] = useState<File | null>(null);
  const [novaFazendaLogoPreview, setNovaFazendaLogoPreview] = useState<string | null>(null);

  const [novoCampo, setNovoCampo] = useState({ label: "", valor: "" });
  
  // Ref for file input
  const novaFazendaLogoRef = useRef<HTMLInputElement>(null);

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
      // Carregar perfil do backend
      try {
        const { data: profileData } = await fetchProfile();
        setProfile(profileData);
        setTelefoneInput(profileData.telefone || "");
      } catch (profileError: any) {
        console.error("Erro ao carregar perfil:", profileError);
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

  // Load WhatsApp messages
  const carregarMensagensWhatsApp = async () => {
    setLoadingMessages(true);
    try {
      const { data } = await fetchWhatsAppMessages({ limit: 20 });
      setWhatsappMessages(data);
    } catch (error: any) {
      console.error("Erro ao carregar mensagens:", error);
    } finally {
      setLoadingMessages(false);
    }
  };

  // Save phone number
  const handleSalvarTelefone = async () => {
    if (!telefoneInput) {
      toast({
        title: "Telefone obrigatório",
        description: "Informe um número de telefone válido.",
        variant: "destructive",
      });
      return;
    }

    setSavingPhone(true);
    try {
      const { data } = await updateProfile({ telefone: telefoneInput });
      setProfile(data);
      setTelefoneInput(data.telefone || "");
      toast({
        title: "Telefone salvo!",
        description: "Seu número foi atualizado com sucesso.",
      });
    } catch (error: any) {
      console.error("Erro ao salvar telefone:", error);
      toast({
        title: "Erro",
        description: error.message || "Não foi possível salvar o telefone.",
        variant: "destructive",
      });
    } finally {
      setSavingPhone(false);
    }
  };

  // Verify phone number
  const handleVerificarTelefone = async () => {
    setVerifyingPhone(true);
    try {
      const result = await verifyPhone();
      if (result.verified) {
        setProfile(prev => prev ? { ...prev, telefoneVerificado: true } : null);
        toast({
          title: "Telefone verificado!",
          description: "Agora você pode usar o WhatsApp para gerenciar ensaios.",
        });
      } else {
        toast({
          title: "Código enviado",
          description: "Verifique seu WhatsApp para confirmar.",
        });
      }
    } catch (error: any) {
      console.error("Erro ao verificar telefone:", error);
      toast({
        title: "Erro",
        description: error.message || "Não foi possível verificar o telefone.",
        variant: "destructive",
      });
    } finally {
      setVerifyingPhone(false);
    }
  };

  // Helper function to upload a file to Supabase storage
  const uploadLogoToStorage = async (file: File): Promise<string> => {
    if (!user) throw new Error("User not authenticated");
    
    const fileExt = file.name.split(".").pop();
    const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("fazenda-logos")
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from("fazenda-logos")
        .getPublicUrl(fileName);

    return publicUrl;
  };

  // Handle logo selection for new farm
  const handleNovaFazendaLogoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files || !event.target.files[0]) return;
    
    const file = event.target.files[0];
    setNovaFazendaLogo(file);
    
    // Create preview URL
    const previewUrl = URL.createObjectURL(file);
    setNovaFazendaLogoPreview(previewUrl);
  };

  // Clear the new farm logo
  const clearNovaFazendaLogo = () => {
    setNovaFazendaLogo(null);
    if (novaFazendaLogoPreview) {
      URL.revokeObjectURL(novaFazendaLogoPreview);
      setNovaFazendaLogoPreview(null);
    }
    if (novaFazendaLogoRef.current) {
      novaFazendaLogoRef.current.value = "";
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
      // First, upload the logo if one was selected
      let logoUrl: string | undefined;
      if (novaFazendaLogo) {
        try {
          logoUrl = await uploadLogoToStorage(novaFazendaLogo);
        } catch (uploadError: any) {
          console.error("Erro ao fazer upload do logo:", uploadError);
          // Continue without logo if upload fails
          toast({
            title: "Aviso",
            description: "Não foi possível fazer upload do logo, mas a fazenda será criada.",
            variant: "default",
          });
        }
      }

      const { data } = await createFazenda({
        nome: novaFazenda.nome,
        endereco: novaFazenda.endereco || undefined,
        cidade: novaFazenda.cidade || undefined,
        estado: novaFazenda.estado || undefined,
        telefone: novaFazenda.telefone || undefined,
        email: novaFazenda.email || undefined,
        logoUrl: logoUrl,
      });

      const newFazenda: Fazenda = {
        id: data.id,
        nome: data.nome,
        logoUrl: data.logoUrl || logoUrl || null,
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
      
      // Clear logo preview
      clearNovaFazendaLogo();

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
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="fazendas">Fazendas</TabsTrigger>
            <TabsTrigger value="whatsapp" onClick={() => carregarMensagensWhatsApp()}>WhatsApp</TabsTrigger>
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
                
                {/* Logo Upload for New Farm */}
                <div className="space-y-2">
                  <Label>Logo da Fazenda (opcional)</Label>
                  <div className="flex items-center gap-4">
                    {novaFazendaLogoPreview ? (
                      <div className="relative">
                        <img
                          src={novaFazendaLogoPreview}
                          alt="Preview do logo"
                          className="w-20 h-20 object-contain border rounded-lg bg-muted/30"
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="icon"
                          className="absolute -top-2 -right-2 w-6 h-6"
                          onClick={clearNovaFazendaLogo}
                        >
                          <X className="w-3 h-3" />
                        </Button>
                      </div>
                    ) : (
                      <div className="w-20 h-20 border-2 border-dashed rounded-lg flex items-center justify-center bg-muted/30">
                        <Building2 className="w-8 h-8 text-muted-foreground" />
                      </div>
                    )}
                    <div className="flex-1">
                      <input
                        ref={novaFazendaLogoRef}
                        type="file"
                        accept="image/*"
                        onChange={handleNovaFazendaLogoChange}
                        className="hidden"
                        id="novaFazendaLogo"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => novaFazendaLogoRef.current?.click()}
                      >
                        <ImagePlus className="w-4 h-4 mr-2" />
                        {novaFazendaLogoPreview ? "Alterar Logo" : "Selecionar Logo"}
                      </Button>
                      <p className="text-sm text-muted-foreground mt-1">
                        JPG, PNG ou SVG. Máx. 2MB
                      </p>
                    </div>
                  </div>
                </div>

                <Button onClick={handleCriarFazenda} disabled={creatingFazenda} className="w-full">
                  {creatingFazenda ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                  <Plus className="w-4 h-4 mr-2" />
                  )}
                  {creatingFazenda ? "Criando..." : "Criar Fazenda"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="whatsapp" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Smartphone className="w-5 h-5" />
                  Integração WhatsApp
                </CardTitle>
                <CardDescription>
                  Configure seu número de telefone para gerenciar ensaios via WhatsApp
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="telefoneWhatsapp">Número de Telefone</Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        id="telefoneWhatsapp"
                        value={telefoneInput}
                        onChange={(e) => setTelefoneInput(e.target.value)}
                        placeholder="(00) 00000-0000"
                        className="flex-1"
                      />
                      <Button 
                        onClick={handleSalvarTelefone} 
                        disabled={savingPhone}
                        variant="outline"
                      >
                        {savingPhone ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Informe seu número com DDD (ex: 11999999999)
                    </p>
                  </div>

                  {profile?.telefone && (
                    <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/30">
                      <div className="flex items-center gap-3">
                        <Smartphone className="w-5 h-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{profile.telefone}</p>
                          <div className="flex items-center gap-2 mt-1">
                            {profile.telefoneVerificado ? (
                              <Badge variant="default" className="bg-green-600">
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Verificado
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                Não verificado
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      {!profile.telefoneVerificado && (
                        <Button 
                          onClick={handleVerificarTelefone}
                          disabled={verifyingPhone}
                          size="sm"
                        >
                          {verifyingPhone ? (
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          ) : null}
                          Verificar
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <div className="border-t pt-6">
                  <h4 className="font-medium mb-4">Como Usar</h4>
                  <div className="space-y-3 text-sm text-muted-foreground">
                    <p>Após verificar seu número, você pode gerenciar ensaios via WhatsApp usando comandos:</p>
                    <ul className="list-disc list-inside space-y-1 ml-2">
                      <li><code className="bg-muted px-1 rounded">/criar_ensaio</code> - Criar novo ensaio</li>
                      <li><code className="bg-muted px-1 rounded">/meus_ensaios</code> - Listar seus ensaios</li>
                      <li><code className="bg-muted px-1 rounded">/status &lt;id&gt;</code> - Ver status de um ensaio</li>
                      <li><code className="bg-muted px-1 rounded">/adicionar_tratamento</code> - Adicionar tratamento</li>
                      <li><code className="bg-muted px-1 rounded">/adicionar_produtividade</code> - Registrar produtividade</li>
                      <li><code className="bg-muted px-1 rounded">/ajuda</code> - Ver todos os comandos</li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>

            {profile?.telefoneVerificado && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquare className="w-5 h-5" />
                    Mensagens Recentes
                  </CardTitle>
                  <CardDescription>
                    Últimas mensagens recebidas via WhatsApp
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {loadingMessages ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : whatsappMessages.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <MessageSquare className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>Nenhuma mensagem recebida ainda</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {whatsappMessages.map((msg) => (
                        <div 
                          key={msg.id} 
                          className="flex items-start gap-3 p-3 border rounded-lg"
                        >
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              {msg.command && (
                                <Badge variant="outline" className="text-xs">
                                  {msg.command}
                                </Badge>
                              )}
                              {msg.processed ? (
                                <Badge variant="default" className="text-xs bg-green-600">
                                  Processado
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-xs">
                                  Pendente
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm">{msg.text || `[${msg.messageType}]`}</p>
                            {msg.ensaio && (
                              <p className="text-xs text-muted-foreground mt-1">
                                Ensaio: {msg.ensaio.nome}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">
                              {new Date(msg.createdAt).toLocaleString('pt-BR')}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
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
