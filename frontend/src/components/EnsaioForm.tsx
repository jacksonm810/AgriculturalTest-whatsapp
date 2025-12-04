import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { createEnsaio, updateEnsaio, fetchFazendas, CreateEnsaioPayload, UpdateEnsaioPayload, EnsaioListItem } from "@/lib/api";
import { Loader2 } from "lucide-react";

interface FazendaOption {
  id: string;
  nome: string;
}

interface EnsaioFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ensaio?: EnsaioListItem | null;
  onSuccess?: () => void;
}

const CULTURAS = [
  "Soja",
  "Milho",
  "Algodão",
  "Trigo",
  "Café",
  "Cana-de-açúcar",
  "Feijão",
  "Arroz",
  "Outros"
];

const SAFRAS = [
  "2024/25",
  "2025/26",
  "2023/24",
  "2022/23"
];

const STATUS_OPTIONS = [
  { value: "RASCUNHO", label: "Rascunho" },
  { value: "EM_ANDAMENTO", label: "Em andamento" },
  { value: "CONCLUIDO", label: "Concluído" },
  { value: "CANCELADO", label: "Cancelado" }
];

export const EnsaioForm = ({ open, onOpenChange, ensaio, onSuccess }: EnsaioFormProps) => {
  const [loading, setLoading] = useState(false);
  const [fazendas, setFazendas] = useState<FazendaOption[]>([]);
  const [loadingFazendas, setLoadingFazendas] = useState(true);

  // Form state
  const [nome, setNome] = useState("");
  const [cultura, setCultura] = useState("");
  const [safra, setSafra] = useState("");
  const [fazendaId, setFazendaId] = useState<string>("");
  const [responsavel, setResponsavel] = useState("");
  const [status, setStatus] = useState("RASCUNHO");

  const isEditMode = !!ensaio;

  // Load fazendas
  useEffect(() => {
    const loadFazendas = async () => {
      try {
        const response = await fetchFazendas();
        setFazendas(response.data);
      } catch (error) {
        console.error("Error loading fazendas:", error);
      } finally {
        setLoadingFazendas(false);
      }
    };

    if (open) {
      loadFazendas();
    }
  }, [open]);

  // Populate form for edit mode
  useEffect(() => {
    if (ensaio) {
      setNome(ensaio.nome);
      setCultura(ensaio.cultura);
      setSafra(ensaio.safra);
      setFazendaId(ensaio.fazenda?.id || "");
      setResponsavel(ensaio.responsavel || "");
      setStatus(ensaio.status);
    } else {
      // Reset form for create mode
      setNome("");
      setCultura("");
      setSafra(SAFRAS[0]);
      setFazendaId("");
      setResponsavel("");
      setStatus("RASCUNHO");
    }
  }, [ensaio, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nome.trim()) {
      toast({
        title: "Nome obrigatório",
        description: "Por favor, informe o nome do ensaio.",
        variant: "destructive"
      });
      return;
    }

    if (!cultura) {
      toast({
        title: "Cultura obrigatória",
        description: "Por favor, selecione a cultura.",
        variant: "destructive"
      });
      return;
    }

    if (!safra) {
      toast({
        title: "Safra obrigatória",
        description: "Por favor, selecione a safra.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);

    try {
      if (isEditMode) {
        const updateData: UpdateEnsaioPayload = {
          nome: nome.trim(),
          cultura,
          safra,
          fazendaId: fazendaId || null,
          responsavel: responsavel.trim() || null,
          status
        };
        await updateEnsaio(ensaio!.id, updateData);
        toast({
          title: "Ensaio atualizado",
          description: "O ensaio foi atualizado com sucesso."
        });
      } else {
        const createData: CreateEnsaioPayload = {
          nome: nome.trim(),
          cultura,
          safra,
          fazendaId: fazendaId || undefined,
          responsavel: responsavel.trim() || undefined,
          status
        };
        await createEnsaio(createData);
        toast({
          title: "Ensaio criado",
          description: "O novo ensaio foi criado com sucesso."
        });
      }

      onOpenChange(false);
      onSuccess?.();
    } catch (error: any) {
      console.error("Error saving ensaio:", error);
      toast({
        title: "Erro ao salvar",
        description: error.message || "Não foi possível salvar o ensaio. Tente novamente.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>{isEditMode ? "Editar Ensaio" : "Novo Ensaio"}</DialogTitle>
          <DialogDescription>
            {isEditMode
              ? "Altere as informações do ensaio abaixo."
              : "Preencha as informações para criar um novo ensaio comparativo."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="nome">Nome do Ensaio *</Label>
            <Input
              id="nome"
              placeholder="Ex: Ensaio Soja Fazenda Norte 2024"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="cultura">Cultura *</Label>
              <Select value={cultura} onValueChange={setCultura} disabled={loading}>
                <SelectTrigger id="cultura">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {CULTURAS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="safra">Safra *</Label>
              <Select value={safra} onValueChange={setSafra} disabled={loading}>
                <SelectTrigger id="safra">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {SAFRAS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fazenda">Fazenda</Label>
            <Select 
              value={fazendaId} 
              onValueChange={setFazendaId} 
              disabled={loading || loadingFazendas}
            >
              <SelectTrigger id="fazenda">
                <SelectValue placeholder={loadingFazendas ? "Carregando..." : "Selecione (opcional)"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">Nenhuma</SelectItem>
                {fazendas.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="responsavel">Responsável</Label>
            <Input
              id="responsavel"
              placeholder="Nome do técnico responsável"
              value={responsavel}
              onChange={(e) => setResponsavel(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select value={status} onValueChange={setStatus} disabled={loading}>
              <SelectTrigger id="status">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {STATUS_OPTIONS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <DialogFooter className="pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isEditMode ? "Salvar Alterações" : "Criar Ensaio"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

