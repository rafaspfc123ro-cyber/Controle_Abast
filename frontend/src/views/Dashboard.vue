<script setup>
import { computed, onMounted, ref } from 'vue'
import { BarChart3, WifiOff, RefreshCw, Database, Loader2 } from 'lucide-vue-next'
import { useRegistrosStore } from '../stores/registros'
import DashboardFilters from '../components/dashboard/DashboardFilters.vue'
import DashboardKpis from '../components/dashboard/DashboardKpis.vue'
import DashboardCharts from '../components/dashboard/DashboardCharts.vue'
import DashboardTable from '../components/dashboard/DashboardTable.vue'
import {
  DASHBOARD_MOCK_REGISTROS,
  normalizarRegistroDashboard,
} from '../components/dashboard/dashboardMockData'

const store = useRegistrosStore()

const carregando = ref(false)
const apiOffline = ref(false)
const usarDemoOffline = ref(false)

const filtros = ref({
  dataInicio: '',
  dataFim: '',
  marca: '',
  fabrica: '',
  processo: '',
  produto: '',
})

async function carregarDados() {
  carregando.value = true
  try {
    const res = await store.fetchRegistros()
    if (res && res.ok) {
      apiOffline.value = false
      usarDemoOffline.value = false
    } else {
      apiOffline.value = true
      usarDemoOffline.value = true
    }
  } catch {
    apiOffline.value = true
    usarDemoOffline.value = true
  } finally {
    carregando.value = false
  }
}

onMounted(() => {
  carregarDados()
})

const alternarModoDemo = () => {
  usarDemoOffline.value = !usarDemoOffline.value
  limparFiltros()
}

const limparFiltros = () => {
  filtros.value = {
    dataInicio: '',
    dataFim: '',
    marca: '',
    fabrica: '',
    processo: '',
    produto: '',
  }
}

const registrosBase = computed(() => {
  const fonte = usarDemoOffline.value ? DASHBOARD_MOCK_REGISTROS : store.registros
  return (Array.isArray(fonte) ? fonte : []).map(normalizarRegistroDashboard)
})

const opcoesMarcas = computed(() =>
  [...new Set(registrosBase.value.map((r) => r.marca).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  ),
)

const opcoesFabricas = computed(() =>
  [...new Set(registrosBase.value.map((r) => r.fabrica).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  ),
)

const opcoesProcessos = computed(() =>
  [...new Set(registrosBase.value.map((r) => r.processo).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  ),
)

const opcoesProdutos = computed(() =>
  [...new Set(registrosBase.value.map((r) => r.produto).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'pt-BR'),
  ),
)

const registrosFiltrados = computed(() => {
  const f = filtros.value
  const buscaProduto = (f.produto || '').trim().toLowerCase()

  return registrosBase.value.filter((item) => {
    if (f.dataInicio && (!item.dataIso || item.dataIso < f.dataInicio)) return false
    if (f.dataFim && (!item.dataIso || item.dataIso > f.dataFim)) return false
    if (f.marca && item.marca !== f.marca) return false
    if (f.fabrica && item.fabrica !== f.fabrica) return false
    if (f.processo && item.processo !== f.processo) return false
    if (buscaProduto && !item.produto.toLowerCase().includes(buscaProduto)) return false
    return true
  })
})

const kpis = computed(() => {
  const lista = registrosFiltrados.value
  const produtosSet = new Set()
  const processosSet = new Set()
  const fabricasSet = new Set()
  let valorTotal = 0
  let quantidadeTotal = 0

  for (const item of lista) {
    valorTotal += item.valorTotal
    quantidadeTotal += item.qtd
    if (item.produto) produtosSet.add(item.produto)
    if (item.processo) processosSet.add(item.processo)
    if (item.fabrica) fabricasSet.add(item.fabrica)
  }

  return {
    valorTotal,
    quantidadeTotal,
    totalProdutos: produtosSet.size,
    totalProcessos: processosSet.size,
    totalFabricas: fabricasSet.size,
    totalRegistros: lista.length,
  }
})
</script>

<template>
  <div class="dashboard-page">
    <!-- Header -->
    <div class="page-header dashboard-header-row">
      <div>
        <div class="header-badge">
          <BarChart3 :size="15" />
          <span>Inteligência Operacional · Setor Químico</span>
        </div>
        <h1 class="page-title">Painel de Indicadores (Dashboard)</h1>
        <p class="page-subtitle">
          Acompanhamento analítico de consumo químico, custos e distribuição por marca, fábrica e processo
        </p>
      </div>

      <div class="header-actions">
        <button
          type="button"
          class="btn-mode-toggle"
          :class="{ active: usarDemoOffline }"
          @click="alternarModoDemo"
        >
          <Database :size="15" />
          <span>{{ usarDemoOffline ? 'Usando Dados Demo' : 'Visualizar Demo' }}</span>
        </button>

        <button
          type="button"
          class="btn-refresh"
          :disabled="carregando"
          @click="carregarDados"
        >
          <Loader2 v-if="carregando" :size="15" class="spin" />
          <RefreshCw v-else :size="15" />
          <span>Atualizar API</span>
        </button>
      </div>
    </div>

    <!-- Banner de Modo de Visualização Offline -->
    <div v-if="usarDemoOffline" class="offline-banner" role="status">
      <div class="offline-banner-info">
        <div class="offline-icon-box">
          <WifiOff :size="18" />
        </div>
        <div>
          <strong class="offline-title">Modo de visualização offline</strong>
          <p class="offline-desc">
            {{
              apiOffline
                ? 'Não foi possível conectar ao servidor/banco de dados localmente. Exibindo dados de demonstração do setor químico calçadista.'
                : 'Exibindo dados de demonstração do setor químico calçadista para simulação.'
            }}
          </p>
        </div>
      </div>

      <button
        type="button"
        class="btn-retry-api"
        :disabled="carregando"
        @click="carregarDados"
      >
        <RefreshCw :size="14" :class="{ spin: carregando }" />
        <span>Tentar reconectar</span>
      </button>
    </div>

    <!-- Barra de Filtros Combinados -->
    <DashboardFilters
      v-model="filtros"
      :marcas="opcoesMarcas"
      :fabricas="opcoesFabricas"
      :processos="opcoesProcessos"
      :produtos="opcoesProdutos"
      :total-filtrado="registrosFiltrados.length"
      :total-geral="registrosBase.length"
      @limpar="limparFiltros"
    />

    <!-- Cards de KPIs -->
    <DashboardKpis
      :valor-total="kpis.valorTotal"
      :quantidade-total="kpis.quantidadeTotal"
      :total-produtos="kpis.totalProdutos"
      :total-processos="kpis.totalProcessos"
      :total-fabricas="kpis.totalFabricas"
      :total-registros="kpis.totalRegistros"
    />

    <!-- Gráficos Comparativos -->
    <DashboardCharts :registros="registrosFiltrados" />

    <!-- Tabela Consolidada com Ordenação -->
    <DashboardTable :registros="registrosFiltrados" />
  </div>
</template>

<style scoped>
.dashboard-page {
  display: flex;
  flex-direction: column;
  gap: 22px;
  max-width: 1400px;
  margin: 0 auto;
  width: 100%;
}

.dashboard-header-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.header-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: var(--primary-light, #eef2ff);
  color: var(--primary, #4f46e5);
  padding: 6px 14px;
  border-radius: 9999px;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.25px;
  margin-bottom: 8px;
  border: 1px solid #c7d2fe;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.btn-mode-toggle,
.btn-refresh {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  padding: 0 14px;
  border-radius: 10px;
  border: 1px solid var(--border, #e2e8f0);
  background: #ffffff;
  color: var(--text-main, #0f172a);
  font-size: 0.84rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn-mode-toggle:hover,
.btn-refresh:hover:not(:disabled) {
  border-color: #c7d2fe;
  background: #f8fafc;
}

.btn-mode-toggle.active {
  background: #eef2ff;
  border-color: #a5b4fc;
  color: var(--primary, #4f46e5);
}

.btn-refresh:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}

.offline-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 18px;
  border-radius: var(--radius-md, 12px);
  background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
  border: 1px solid #fde68a;
  color: #92400e;
}

.offline-banner-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.offline-icon-box {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(245, 158, 11, 0.16);
  color: #b45309;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.offline-title {
  display: block;
  font-size: 0.9rem;
  font-weight: 700;
  color: #78350f;
}

.offline-desc {
  margin: 2px 0 0;
  font-size: 0.82rem;
  color: #92400e;
}

.btn-retry-api {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  border-radius: 9px;
  border: 1px solid #f59e0b;
  background: #ffffff;
  color: #92400e;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-retry-api:hover:not(:disabled) {
  background: #fffbeb;
}

.spin {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>
