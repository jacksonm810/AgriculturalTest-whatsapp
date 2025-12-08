import { supabase } from "@/integrations/supabase/client";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3300";

async function getAuthToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAuthToken();
  
  if (!token) {
    throw new Error('No authentication token available. Please log in again.');
  }
  
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `API error ${res.status}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Unexpected non-JSON response from API (status ${res.status}). ` +
      `Check VITE_API_URL (currently "${API_URL}") and ensure it points to the backend, ` +
      `not the frontend. Response snippet: ${text.slice(0, 100)}`
    );
  }

  return res.json() as Promise<T>;
}

// ---- Types matching backend responses (simplified) ----

export interface EnsaioListItem {
  id: string;
  nome: string;
  cultura: string;
  safra: string;
  status: string;
  fazenda?: { id: string; nome: string } | null;
  responsavel?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EnsaioDetail extends EnsaioListItem {
  fazenda: any | null;
  tratamento: any | null;
  produtividade: any | null;
  analiseSolo: any | null;
  localizacao: any | null;
  parcelas: any[];
  eventos: any[];
}

export interface TrialKPIsResponse {
  data: {
    produtividade: {
      tratamento: number;
      controle: number;
      delta: number;
      deltaPct: number;
      ic95?: { low: number; high: number };
    };
    roi?: {
      precoSaca: number;
      custoTratamento: number;
      retornoBruto: number;
      lucroLiquido: number;
      roiPercentual: number;
    };
    solo?: {
      phVariacao: number;
      moVariacao: number;
      pVariacao: number;
      kVariacao: number;
      caVariacao: number;
      mgVariacao: number;
    };
  };
}

// ---- API helpers ----

export async function fetchEnsaios(params?: {
  status?: string;
  cultura?: string;
  safra?: string;
  search?: string;
}): Promise<{ data: EnsaioListItem[]; count: number }> {
  const searchParams = new URLSearchParams();
  if (params?.status && params.status !== "todos") searchParams.set("status", params.status);
  if (params?.cultura) searchParams.set("cultura", params.cultura);
  if (params?.safra) searchParams.set("safra", params.safra);
  if (params?.search) searchParams.set("search", params.search);

  const query = searchParams.toString();
  const path = `/api/ensaios${query ? `?${query}` : ""}`;
  return apiFetch<{ data: EnsaioListItem[]; count: number }>(path);
}

export async function fetchEnsaio(id: string): Promise<{ data: EnsaioDetail }> {
  return apiFetch<{ data: EnsaioDetail }>(`/api/ensaios/${id}`);
}

export async function fetchEnsaioKPIs(id: string): Promise<TrialKPIsResponse> {
  return apiFetch<TrialKPIsResponse>(`/api/ensaios/${id}/kpis`);
}

export async function fetchEnsaioEventos(id: string, limit = 50, offset = 0) {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  return apiFetch<{ data: any[]; count: number }>(`/api/ensaios/${id}/eventos?${params.toString()}`);
}

// ---- CRUD Operations ----

export interface CreateEnsaioPayload {
  nome: string;
  cultura: string;
  safra: string;
  fazendaId?: string;
  responsavel?: string;
  status?: string;
}

export interface UpdateEnsaioPayload {
  nome?: string;
  cultura?: string;
  safra?: string;
  fazendaId?: string | null;
  responsavel?: string | null;
  status?: string;
}

export async function createEnsaio(data: CreateEnsaioPayload): Promise<{ data: EnsaioDetail }> {
  return apiFetch<{ data: EnsaioDetail }>('/api/ensaios', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateEnsaio(id: string, data: UpdateEnsaioPayload): Promise<{ data: EnsaioDetail }> {
  return apiFetch<{ data: EnsaioDetail }>(`/api/ensaios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteEnsaio(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(`/api/ensaios/${id}`, {
    method: 'DELETE',
  });
}

// ---- Treatment Operations ----

export interface TratamentoPayload {
  produto: string;
  lote?: string;
  dose: number;
  unidade?: string;
  metodo?: string;
  equipamento?: string;
  dataAplicacao?: string;
  observacoes?: string;
}

export async function addTratamento(ensaioId: string, data: TratamentoPayload): Promise<{ data: any }> {
  return apiFetch<{ data: any }>(`/api/ensaios/${ensaioId}/tratamento`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ---- Productivity Operations ----

export interface ProdutividadePayload {
  tratamentoMedia: number;
  controleMedia: number;
  unidade?: string;
  ic95Low?: number;
  ic95High?: number;
  fonte?: string;
  dataColeta?: string;
  observacoes?: string;
}

export async function addProdutividade(ensaioId: string, data: ProdutividadePayload): Promise<{ data: any }> {
  return apiFetch<{ data: any }>(`/api/ensaios/${ensaioId}/produtividade`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ---- Soil Analysis Operations ----

export interface AnaliseSoloPayload {
  phBaseline?: number;
  phPos?: number;
  moBaseline?: number;
  moPos?: number;
  pBaseline?: number;
  pPos?: number;
  kBaseline?: number;
  kPos?: number;
  caBaseline?: number;
  caPos?: number;
  mgBaseline?: number;
  mgPos?: number;
  dataAnalise?: string;
  laboratorio?: string;
  observacoes?: string;
}

export async function addAnaliseSolo(ensaioId: string, data: AnaliseSoloPayload): Promise<{ data: any }> {
  return apiFetch<{ data: any }>(`/api/ensaios/${ensaioId}/analise-solo`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ---- Location Operations ----

export interface LocalizacaoPayload {
  latitude: number;
  longitude: number;
  areaHectares?: number;
  altitude?: number;
  tipoSolo?: string;
  coordenadas?: any;
}

export async function addLocalizacao(ensaioId: string, data: LocalizacaoPayload): Promise<{ data: any }> {
  return apiFetch<{ data: any }>(`/api/ensaios/${ensaioId}/localizacao`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ---- Farms Operations ----

export interface FazendaItem {
  id: string;
  nome: string;
  logoUrl?: string | null;
  endereco?: string | null;
  cidade?: string | null;
  estado?: string | null;
  telefone?: string | null;
  email?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateFazendaPayload {
  nome: string;
  logoUrl?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  telefone?: string;
  email?: string;
}

export interface UpdateFazendaPayload {
  nome?: string;
  logoUrl?: string;
  endereco?: string;
  cidade?: string;
  estado?: string;
  telefone?: string;
  email?: string;
}

export async function fetchFazendas(): Promise<{ data: FazendaItem[]; count: number }> {
  return apiFetch<{ data: FazendaItem[]; count: number }>('/api/fazendas');
}

export async function fetchFazenda(id: string): Promise<{ data: FazendaItem }> {
  return apiFetch<{ data: FazendaItem }>(`/api/fazendas/${id}`);
}

export async function createFazenda(data: CreateFazendaPayload): Promise<{ data: FazendaItem }> {
  return apiFetch<{ data: FazendaItem }>('/api/fazendas', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateFazenda(id: string, data: UpdateFazendaPayload): Promise<{ data: FazendaItem }> {
  return apiFetch<{ data: FazendaItem }>(`/api/fazendas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteFazenda(id: string): Promise<{ success: boolean; message: string }> {
  return apiFetch<{ success: boolean; message: string }>(`/api/fazendas/${id}`, {
    method: 'DELETE',
  });
}

// ---- Profile Operations ----

export interface ProfileData {
  id: string;
  userId: string;
  nome: string;
  email: string;
  telefone?: string | null;
  telefoneVerificado?: boolean;
  avatarUrl?: string | null;
  roles?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateProfilePayload {
  nome?: string;
  telefone?: string;
  avatarUrl?: string | null;
}

export interface WhatsAppMessageItem {
  id: string;
  fromNumber: string;
  messageType: string;
  text?: string | null;
  command?: string | null;
  processed: boolean;
  ensaio?: { id: string; nome: string } | null;
  createdAt: string;
}

export async function fetchProfile(): Promise<{ data: ProfileData }> {
  return apiFetch<{ data: ProfileData }>('/api/profile');
}

export async function updateProfile(data: UpdateProfilePayload): Promise<{ data: ProfileData; message: string }> {
  return apiFetch<{ data: ProfileData; message: string }>('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function verifyPhone(): Promise<{ message: string; verified: boolean }> {
  return apiFetch<{ message: string; verified: boolean }>('/api/profile/verify-phone', {
    method: 'POST',
  });
}

export async function fetchWhatsAppMessages(params?: {
  limit?: number;
  offset?: number;
}): Promise<{ data: WhatsAppMessageItem[]; count: number }> {
  const searchParams = new URLSearchParams();
  if (params?.limit) searchParams.set('limit', String(params.limit));
  if (params?.offset) searchParams.set('offset', String(params.offset));

  const query = searchParams.toString();
  const path = `/api/profile/whatsapp-messages${query ? `?${query}` : ''}`;
  return apiFetch<{ data: WhatsAppMessageItem[]; count: number }>(path);
}
