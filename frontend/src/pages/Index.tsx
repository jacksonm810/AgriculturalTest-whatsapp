import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Sprout, BarChart3, MapPin, FileText, CheckCircle2 } from "lucide-react";

const Index = () => {
  return (
    <div className="min-h-screen">
      {/* Hero Section */}
      <div className="relative overflow-hidden bg-gradient-to-b from-background via-background to-muted/30">
        <div className="max-w-7xl mx-auto px-6 py-24 sm:py-32">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 bg-primary rounded-full mb-8 shadow-lg">
              <Sprout className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="text-5xl sm:text-6xl font-bold text-foreground mb-6 text-balance">
              Solo Vivo
            </h1>
            <p className="text-xl sm:text-2xl text-muted-foreground mb-8 max-w-3xl mx-auto text-balance">
              Painel de Gestão de Ensaios Agrícolas
            </p>
            <p className="text-lg text-muted-foreground mb-12 max-w-2xl mx-auto">
              Visualize e gerencie ensaios comparativos Tratamento vs Controle com dados integrados do campo via WhatsApp
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button asChild size="lg" className="text-lg">
                <Link to="/login">Acessar Painel</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="text-lg">
                <Link to="/ensaios">Ver Ensaios</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-7xl mx-auto px-6 py-24">
        <h2 className="text-3xl font-bold text-center text-foreground mb-16">
          Funcionalidades Principais
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="text-center p-6 rounded-lg bg-card border border-border hover:shadow-lg transition-shadow">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <CheckCircle2 className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Protocolos</h3>
            <p className="text-muted-foreground">
              Visualize dados completos de tratamento, doses e aplicações
            </p>
          </div>

          <div className="text-center p-6 rounded-lg bg-card border border-border hover:shadow-lg transition-shadow">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Análises</h3>
            <p className="text-muted-foreground">
              KPIs de produtividade, solo químico, ROI e intervalos de confiança
            </p>
          </div>

          <div className="text-center p-6 rounded-lg bg-card border border-border hover:shadow-lg transition-shadow">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <MapPin className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Mapas</h3>
            <p className="text-muted-foreground">
              Visualização georreferenciada das áreas de tratamento e controle
            </p>
          </div>

          <div className="text-center p-6 rounded-lg bg-card border border-border hover:shadow-lg transition-shadow">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Relatórios</h3>
            <p className="text-muted-foreground">
              Geração de PDFs profissionais com tema Solo Vivo
            </p>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-primary/5 border-y border-border">
        <div className="max-w-4xl mx-auto px-6 py-16 text-center">
          <h2 className="text-3xl font-bold text-foreground mb-4">
            Pronto para começar?
          </h2>
          <p className="text-lg text-muted-foreground mb-8">
            Acesse o painel e explore seus ensaios agrícolas com dados precisos e visualizações intuitivas
          </p>
          <Button asChild size="lg">
            <Link to="/login">Entrar no Sistema</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Index;
