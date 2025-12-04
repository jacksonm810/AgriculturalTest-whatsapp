import { Link, useParams } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Download, FileText, Share2, Calendar, User, MapPin, Sprout, TrendingUp, CheckCircle2, AlertCircle, Plus } from "lucide-react";
import { KPICard } from "@/components/KPICard";
import { ProductivityChart } from "@/components/ProductivityChart";
import { SoilChemistryChart } from "@/components/SoilChemistryChart";
import { MapView } from "@/components/MapView";
import { generateEnsaioReport } from "@/lib/pdf-export";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { fetchEnsaio, fetchEnsaioKPIs } from "@/lib/api";

// Map Prisma enum values to frontend display values
const mapEnumToDisplay = (status: string): string => {
  const statusMap: Record<string, string> = {
    "EM_ANDAMENTO": "Em andamento",
    "CONCLUIDO": "Concluído",
    "CANCELADO": "Cancelado",
    "RASCUNHO": "Rascunho",
  };
  return statusMap[status] || status;
};

const EnsaioDetalhe = () => {
  const { id } = useParams();
  const [ensaio, setEnsaio] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<any | null>(null);

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      try {
        const { data: ensaioData } = await fetchEnsaio(id);
        
        // Try to get KPIs, but don't fail if they don't exist
        let kpiData: any = null;
        try {
          const kpiRes = await fetchEnsaioKPIs(id);
          kpiData = kpiRes.data;
          setKpis(kpiData);
        } catch (kpiError) {
          console.warn("No KPIs available for this trial:", kpiError);
        }

        // Adapt backend data shape to what this page expects
        const produtividade = ensaioData.produtividade
          ? {
              tratamento: {
                media: ensaioData.produtividade.tratamentoMedia ?? 0,
                unidade: ensaioData.produtividade.unidade ?? "kg/ha",
              },
              controle: {
                media: ensaioData.produtividade.controleMedia ?? 0,
                unidade: ensaioData.produtividade.unidade ?? "kg/ha",
              },
              delta: ensaioData.produtividade.delta ?? 0,
              delta_pct: ensaioData.produtividade.deltaPct ?? 0,
              ic95_low: ensaioData.produtividade.ic95Low,
              ic95_high: ensaioData.produtividade.ic95High,
              fonte: ensaioData.produtividade.fonte ?? "Não informado",
            }
          : {
              tratamento: { media: 0, unidade: "kg/ha" },
              controle: { media: 0, unidade: "kg/ha" },
              delta: 0,
              delta_pct: 0,
              ic95_low: null,
              ic95_high: null,
              fonte: "Dados não registrados",
            };

        const solo = ensaioData.analiseSolo
          ? {
              pH_baseline: ensaioData.analiseSolo.phBaseline,
              pH_pos: ensaioData.analiseSolo.phPos,
              MO_baseline: ensaioData.analiseSolo.moBaseline,
              MO_pos: ensaioData.analiseSolo.moPos,
              P_baseline: ensaioData.analiseSolo.pBaseline,
              P_pos: ensaioData.analiseSolo.pPos,
              K_baseline: ensaioData.analiseSolo.kBaseline,
              K_pos: ensaioData.analiseSolo.kPos,
              Ca_baseline: ensaioData.analiseSolo.caBaseline,
              Ca_pos: ensaioData.analiseSolo.caPos,
              Mg_baseline: ensaioData.analiseSolo.mgBaseline,
              Mg_pos: ensaioData.analiseSolo.mgPos,
            }
          : null;

        const localizacao = ensaioData.localizacao
          ? {
              latitude: ensaioData.localizacao.latitude,
              longitude: ensaioData.localizacao.longitude,
              area_hectares: ensaioData.localizacao.areaHectares,
              altitude: ensaioData.localizacao.altitude,
              tipo_solo: ensaioData.localizacao.tipoSolo,
            }
          : null;

        const roi = kpiData?.roi
          ? {
              preco: kpiData.roi.precoSaca ?? 0,
              custo: kpiData.roi.custoTratamento ?? 0,
              retorno: kpiData.roi.retornoBruto ?? 0,
            }
          : {
              preco: 0,
              custo: 0,
              retorno: 0,
            };

        setEnsaio({
          id: ensaioData.id,
          nome: ensaioData.nome,
          cultura: ensaioData.cultura,
          safra: ensaioData.safra,
          fazenda: ensaioData.fazenda?.nome ?? "",
          responsavel: ensaioData.responsavel ?? "",
          status: mapEnumToDisplay(ensaioData.status),
          updated_at: ensaioData.updatedAt,
          tratamento: ensaioData.tratamento ?? {
            produto: "Não informado",
            lote: "-",
            dose: 0,
            unidade: "L/ha",
            metodo: "-",
            equipamento: "-",
            dataAplicacao: new Date().toISOString(),
          },
          produtividade,
          roi,
          solo,
          localizacao,
        });
      } catch (error) {
        console.error(error);
        toast({
          title: "Erro ao carregar ensaio",
          description: "Não foi possível carregar os dados do ensaio.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const hasCompleteTreatment =
    ensaio?.tratamento?.produto && ensaio?.tratamento?.dose && ensaio?.tratamento?.dataAplicacao;
  const hasProductivity = ensaio?.produtividade?.tratamento?.media > 0;

  const handleExportPDF = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!ensaio) return;
      await generateEnsaioReport(ensaio, user?.id);
      toast({
        title: "PDF gerado com sucesso!",
        description: "O relatório foi baixado para seu dispositivo.",
      });
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      toast({
        title: "Erro ao gerar PDF",
        description: "Não foi possível gerar o relatório. Tente novamente.",
        variant: "destructive",
      });
    }
  };

  if (loading || !ensaio) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        Carregando ensaio...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" asChild>
              <Link to="/ensaios">
                <ArrowLeft className="w-4 h-4 mr-2" />
                Voltar para Ensaios
              </Link>
            </Button>
            <div className="flex gap-2">
              <Button variant="outline">
                <Share2 className="w-4 h-4 mr-2" />
                Compartilhar
              </Button>
              <Button onClick={handleExportPDF}>
                <FileText className="w-4 h-4 mr-2" />
                Gerar Relatório Comparativo
              </Button>
            </div>
          </div>
          
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-3xl font-bold text-foreground">{ensaio.nome}</h1>
                <Badge 
                  variant={ensaio.status === "Concluído" ? "default" : "secondary"}
                  className={
                    ensaio.status === "Em andamento" ? "bg-accent text-accent-foreground" : 
                    ensaio.status === "Rascunho" ? "bg-muted text-muted-foreground" :
                    ensaio.status === "Cancelado" ? "bg-destructive text-destructive-foreground" : ""
                  }
                >
                  {ensaio.status}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4" />
                  {ensaio.cultura} • Safra {ensaio.safra}
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  {ensaio.fazenda}
                </div>
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  {ensaio.responsavel}
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  Atualizado em {new Date(ensaio.updated_at).toLocaleDateString("pt-BR")}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className={hasCompleteTreatment ? "border-primary/30" : "border-accent/50"}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Dados do Tratamento</p>
                  <p className="text-2xl font-bold">
                    {hasCompleteTreatment ? "Completo" : "Pendente"}
                  </p>
                </div>
                {hasCompleteTreatment ? (
                  <CheckCircle2 className="w-8 h-8 text-primary" />
                ) : (
                  <AlertCircle className="w-8 h-8 text-accent" />
                )}
              </div>
            </CardContent>
          </Card>
          
          <Card className={hasProductivity ? "border-primary/30" : "border-accent/50"}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Dados de Produtividade</p>
                  <p className="text-2xl font-bold">
                    {hasProductivity ? "Disponível" : "Aguardando"}
                  </p>
                </div>
                {hasProductivity ? (
                  <CheckCircle2 className="w-8 h-8 text-primary" />
                ) : (
                  <AlertCircle className="w-8 h-8 text-accent" />
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content Tabs */}
        <Tabs defaultValue="resumo" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="resumo">Resumo</TabsTrigger>
            <TabsTrigger value="tratamento">Tratamento</TabsTrigger>
            <TabsTrigger value="produtividade">Produtividade</TabsTrigger>
            <TabsTrigger value="solo">Solo</TabsTrigger>
          </TabsList>

          <TabsContent value="resumo" className="space-y-6 mt-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KPICard
                label="Ganho de Produtividade"
                value={ensaio.produtividade.delta}
                unit="kg/ha"
                delta={ensaio.produtividade.delta}
                deltaPct={ensaio.produtividade.delta_pct}
                confidence={{ low: ensaio.produtividade.ic95_low, high: ensaio.produtividade.ic95_high }}
              />
              <KPICard
                label="ROI Estimado"
                value={ensaio.roi.retorno}
                unit="R$/ha"
                delta={ensaio.roi.retorno - ensaio.roi.custo}
                deltaPct={((ensaio.roi.retorno - ensaio.roi.custo) / ensaio.roi.custo) * 100}
              />
              <KPICard
                label="Produtividade Tratamento"
                value={ensaio.produtividade.tratamento.media}
                unit="kg/ha"
                comparison={{
                  value: ensaio.produtividade.controle.media,
                  label: "Controle"
                }}
              />
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <ProductivityChart
                tratamento={ensaio.produtividade.tratamento.media}
                controle={ensaio.produtividade.controle.media}
              />
              <SoilChemistryChart data={ensaio.solo} />
            </div>

            {/* Map */}
            <MapView 
              localizacao={ensaio.localizacao} 
              nome={ensaio.nome}
            />
          </TabsContent>

          <TabsContent value="tratamento" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Protocolo de Tratamento</CardTitle>
                <CardDescription>Detalhes da aplicação realizada no ensaio</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Produto</label>
                  <p className="text-lg mt-1">{ensaio.tratamento?.produto ?? "Não informado"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Lote</label>
                  <p className="text-lg mt-1">{ensaio.tratamento?.lote ?? "-"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Dose</label>
                  <p className="text-lg mt-1">{ensaio.tratamento?.dose ?? 0} {ensaio.tratamento?.unidade ?? "L/ha"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Método</label>
                  <p className="text-lg mt-1">{ensaio.tratamento?.metodo ?? "-"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Equipamento</label>
                  <p className="text-lg mt-1">{ensaio.tratamento?.equipamento ?? "-"}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Data da Aplicação</label>
                  <p className="text-lg mt-1">
                    {ensaio.tratamento?.dataAplicacao ? 
                      new Date(ensaio.tratamento.dataAplicacao).toLocaleDateString("pt-BR", {
                        day: "2-digit",
                        month: "long",
                        year: "numeric"
                      }) : "Não informado"
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="produtividade" className="space-y-6 mt-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KPICard
                label="Tratamento"
                value={ensaio.produtividade.tratamento.media}
                unit="kg/ha"
              />
              <KPICard
                label="Controle"
                value={ensaio.produtividade.controle.media}
                unit="kg/ha"
              />
              <KPICard
                label="Diferença"
                value={ensaio.produtividade.delta}
                unit="kg/ha"
                delta={ensaio.produtividade.delta}
                deltaPct={ensaio.produtividade.delta_pct}
              />
            </div>
            
            <Card>
              <CardHeader>
                <CardTitle>Análise de Produtividade</CardTitle>
                <CardDescription>Comparação entre áreas tratada e controle</CardDescription>
              </CardHeader>
              <CardContent>
                <ProductivityChart
                  tratamento={ensaio.produtividade.tratamento.media}
                  controle={ensaio.produtividade.controle.media}
                />
                <div className="mt-6 p-4 bg-muted/30 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>Fonte dos dados:</strong> {ensaio.produtividade.fonte}
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    <strong>Intervalo de confiança (95%):</strong> {ensaio.produtividade.ic95_low} - {ensaio.produtividade.ic95_high} kg/ha
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="solo" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>Análise Química do Solo</CardTitle>
                <CardDescription>Comparação dos indicadores antes e após o tratamento</CardDescription>
              </CardHeader>
              <CardContent>
                <SoilChemistryChart data={ensaio.solo} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default EnsaioDetalhe;
