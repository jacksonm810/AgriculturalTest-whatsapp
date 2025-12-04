import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Filter, Sprout, Calendar, User, MapPin, Download, Settings, Trash2, Pencil } from "lucide-react";
import { generateEnsaiosListReport } from "@/lib/pdf-export";
import { toast } from "@/hooks/use-toast";
import { fetchEnsaios, deleteEnsaio, EnsaioListItem } from "@/lib/api";
import { EnsaioForm } from "@/components/EnsaioForm";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const Ensaios = () => {
  const { signOut, profile, hasRole } = useAuth();
  const [ensaios, setEnsaios] = useState<EnsaioListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [noData, setNoData] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const toastShownRef = useRef(false);
  
  // Form dialog state
  const [formOpen, setFormOpen] = useState(false);
  const [editingEnsaio, setEditingEnsaio] = useState<EnsaioListItem | null>(null);
  
  // Delete dialog state
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingEnsaio, setDeletingEnsaio] = useState<EnsaioListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Map frontend display values to Prisma enum values
  const mapStatusToEnum = (status: string): string | undefined => {
    if (status === "todos") return undefined;
    const statusMap: Record<string, string> = {
      "Em andamento": "EM_ANDAMENTO",
      "Concluído": "CONCLUIDO",
      "CANCELADO": "CANCELADO",
      "RASCUNHO": "RASCUNHO",
    };
    return statusMap[status] || status.toUpperCase().replace(/\s+/g, "_").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  };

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

  const loadEnsaios = async () => {
      try {
        setNoData(false);
        const { data } = await fetchEnsaios({
        status: mapStatusToEnum(statusFilter),
          search: searchTerm || undefined,
        });

        if (!data || data.length === 0) {
          setEnsaios([]);
          setNoData(true);
          return;
        }

        setEnsaios(
          data.map((e) => ({
            ...e,
            fazendaNome: e.fazenda?.nome ?? "",
          })) as any
        );
      } catch (error) {
        console.error(error);
        toast({
          title: "Erro ao carregar ensaios",
          description: "Não foi possível carregar os ensaios do servidor.",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    };

  useEffect(() => {
    loadEnsaios();
  }, [statusFilter, searchTerm]);

  // Show toast when no data is available (only once)
  useEffect(() => {
    if (!loading && noData && !toastShownRef.current) {
      toast({
        title: "Nenhum ensaio encontrado",
        description: "Ainda não há dados de ensaios cadastrados. Assim que os primeiros ensaios forem registrados, eles aparecerão aqui.",
        variant: "blue",
      });
      toastShownRef.current = true;
    }
    // Reset toast flag when data is found
    if (!loading && !noData) {
      toastShownRef.current = false;
    }
  }, [loading, noData]);

  const filteredEnsaios = ensaios.filter((ensaio: any) => {
    const matchesSearch = ensaio.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         ensaio.cultura.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (ensaio.fazendaNome || "").toLowerCase().includes(searchTerm.toLowerCase());
    
    // Convert enum status to display format for comparison
    const displayStatus = mapEnumToDisplay(ensaio.status);
    const matchesStatus = statusFilter === "todos" || 
                         displayStatus === statusFilter || 
                         ensaio.status === mapStatusToEnum(statusFilter);
    return matchesSearch && matchesStatus;
  });

  const handleExportList = () => {
    try {
      generateEnsaiosListReport(filteredEnsaios);
      toast({
        title: "PDF gerado com sucesso!",
        description: `Lista com ${filteredEnsaios.length} ensaio(s) exportada.`,
      });
    } catch (error) {
      toast({
        title: "Erro ao gerar PDF",
        description: "Não foi possível exportar a lista. Tente novamente.",
        variant: "destructive",
      });
    }
  };

  const handleEditEnsaio = (e: React.MouseEvent, ensaio: EnsaioListItem) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingEnsaio(ensaio);
    setFormOpen(true);
  };

  const handleDeleteClick = (e: React.MouseEvent, ensaio: EnsaioListItem) => {
    e.preventDefault();
    e.stopPropagation();
    setDeletingEnsaio(ensaio);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingEnsaio) return;
    
    setDeleting(true);
    try {
      await deleteEnsaio(deletingEnsaio.id);
      toast({
        title: "Ensaio excluído",
        description: "O ensaio foi removido com sucesso.",
      });
      setDeleteDialogOpen(false);
      setDeletingEnsaio(null);
      loadEnsaios();
    } catch (error: any) {
      toast({
        title: "Erro ao excluir",
        description: error.message || "Não foi possível excluir o ensaio.",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  const handleFormSuccess = () => {
    loadEnsaios();
  };

  return (
    <div className="min-h-screen p-6">
      {/* Header */}
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary rounded-full flex items-center justify-center">
              <Sprout className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Solo Vivo</h1>
              <p className="text-sm text-muted-foreground">
                Bem-vindo, {profile?.nome || "Usuário"}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={handleExportList} variant="outline">
              <Download className="w-4 h-4 mr-2" />
              Exportar Lista
            </Button>
            <Button variant="outline" asChild>
              <Link to="/configuracoes">
                <Settings className="w-4 h-4 mr-2" />
                Configurações
              </Link>
            </Button>
            <Button onClick={signOut} variant="outline">
              Sair
            </Button>
          </div>
        </div>

        {/* Filters */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-xl">Ensaios Cadastrados</CardTitle>
            <CardDescription>Visualize e gerencie seus ensaios de campo</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome, cultura ou fazenda..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-full md:w-48">
                  <Filter className="w-4 h-4 mr-2" />
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os status</SelectItem>
                  <SelectItem value="Em andamento">Em andamento</SelectItem>
                  <SelectItem value="Concluído">Concluído</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Loading state */}
        {loading && (
          <Card className="mb-4">
            <CardContent className="py-6 text-center text-muted-foreground">
              Carregando ensaios...
            </CardContent>
          </Card>
        )}

        {/* Trial Cards */}
        {!loading && !noData && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEnsaios.map((ensaio) => (
            <Link key={ensaio.id} to={`/ensaios/${ensaio.id}`}>
                <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer group">
                <CardHeader>
                  <div className="flex items-start justify-between mb-2">
                    <CardTitle className="text-lg line-clamp-2">{ensaio.nome}</CardTitle>
                      <div className="flex items-center gap-2">
                    <Badge 
                          variant={mapEnumToDisplay(ensaio.status) === "Concluído" ? "default" : "secondary"}
                          className={mapEnumToDisplay(ensaio.status) === "Em andamento" ? "bg-accent text-accent-foreground" : ""}
                    >
                          {mapEnumToDisplay(ensaio.status)}
                    </Badge>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        className="h-7 px-2"
                        onClick={(e) => handleEditEnsaio(e, ensaio)}
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" />
                        Editar
                      </Button>
                      <Button 
                        size="sm" 
                        variant="ghost" 
                        className="h-7 px-2 text-destructive hover:text-destructive"
                        onClick={(e) => handleDeleteClick(e, ensaio)}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Excluir
                      </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Sprout className="w-4 h-4" />
                    <span>{ensaio.cultura} • Safra {ensaio.safra}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                      <span className="line-clamp-1">{(ensaio as any).fazendaNome || "Sem fazenda"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <User className="w-4 h-4" />
                      <span>{ensaio.responsavel || "Não informado"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="w-4 h-4" />
                      <span>Atualizado em {new Date(ensaio.updatedAt).toLocaleDateString("pt-BR")}</span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
        )}

        {/* Empty state */}
        {!loading && noData && (
          <Card className="text-center py-12">
            <CardContent>
              <Sprout className="w-16 h-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">Nenhum ensaio encontrado</h3>
              <p className="text-muted-foreground">
                Ainda não há ensaios cadastrados. Os ensaios registrados via WhatsApp aparecerão aqui.
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Ensaio Form Dialog */}
      <EnsaioForm
        open={formOpen}
        onOpenChange={setFormOpen}
        ensaio={editingEnsaio}
        onSuccess={handleFormSuccess}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir Ensaio</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o ensaio "{deletingEnsaio?.nome}"? 
              Esta ação não pode ser desfeita e todos os dados associados serão perdidos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Ensaios;
