<script setup>
import { computed, ref } from 'vue'
import { ArrowUpDown, ArrowUp, ArrowDown, TableProperties } from 'lucide-vue-next'
import BrandLogo from '../BrandLogo.vue'
import { formatarMoedaBRL, formatarQuantidade } from './dashboardMockData'

const props = defineProps({
  registros: {
    type: Array,
    default: () => [],
  },
})

const colunas = [
  { key: 'marca', label: 'Marca', align: 'left' },
  { key: 'fabrica', label: 'Fábrica', align: 'left' },
  { key: 'processo', label: 'Processo', align: 'left' },
  { key: 'produto', label: 'Produto', align: 'left' },
  { key: 'qtd', label: 'Quantidade', align: 'right' },
  { key: 'valorTotal', label: 'Valor', align: 'right' },
]

const sortKey = ref('valorTotal')
const sortDir = ref('desc')

function alternarOrdenacao(key) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  } else {
    sortKey.value = key
    sortDir.value = key === 'qtd' || key === 'valorTotal' ? 'desc' : 'asc'
  }
}

const linhasConsolidadas = computed(() => {
  const mapa = new Map()

  for (const r of props.registros) {
    const marca = r.marca || 'SEM MARCA'
    const fabrica = r.fabrica || 'NÃO INFORMADA'
    const processo = r.processo || 'Abastecimento'
    const produto = r.produto || 'Não informado'
    const chave = `${marca}||${fabrica}||${processo}||${produto}`

    const atual = mapa.get(chave) || {
      chave,
      marca,
      fabrica,
      processo,
      produto,
      qtd: 0,
      valorTotal: 0,
    }
    atual.qtd += Number(r.qtd) || 0
    atual.valorTotal += Number(r.valorTotal) || 0
    mapa.set(chave, atual)
  }

  const lista = Array.from(mapa.values())
  const fator = sortDir.value === 'asc' ? 1 : -1

  return lista.sort((a, b) => {
    const va = a[sortKey.value]
    const vb = b[sortKey.value]
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * fator
    }
    return String(va).localeCompare(String(vb), 'pt-BR') * fator
  })
})

const totalQuantidade = computed(() =>
  linhasConsolidadas.value.reduce((acc, item) => acc + item.qtd, 0),
)

const totalValor = computed(() =>
  linhasConsolidadas.value.reduce((acc, item) => acc + item.valorTotal, 0),
)
</script>

<template>
  <section class="table-card">
    <header class="table-header">
      <div class="table-title-wrap">
        <div class="table-icon">
          <TableProperties :size="18" />
        </div>
        <div>
          <h3 class="table-title">Tabela Consolidada</h3>
          <p class="table-subtitle">
            Agrupamento por Marca, Fábrica, Processo e Produto ({{ linhasConsolidadas.length }} linha(s))
          </p>
        </div>
      </div>
    </header>

    <div class="table-responsive">
      <table class="consolidated-table">
        <thead>
          <tr>
            <th
              v-for="col in colunas"
              :key="col.key"
              :class="[col.align === 'right' ? 'text-right' : 'text-left', { active: sortKey === col.key }]"
              @click="alternarOrdenacao(col.key)"
            >
              <button type="button" class="sort-btn" :class="{ 'align-right': col.align === 'right' }">
                <span>{{ col.label }}</span>
                <ArrowUp v-if="sortKey === col.key && sortDir === 'asc'" :size="14" />
                <ArrowDown v-else-if="sortKey === col.key && sortDir === 'desc'" :size="14" />
                <ArrowUpDown v-else :size="14" class="sort-idle" />
              </button>
            </th>
          </tr>
        </thead>

        <tbody v-if="linhasConsolidadas.length > 0">
          <tr v-for="linha in linhasConsolidadas" :key="linha.chave">
            <td>
              <div class="brand-cell">
                <span class="table-logo-wrap">
                  <BrandLogo :marca="linha.marca" />
                </span>
                <span class="brand-text">{{ linha.marca }}</span>
              </div>
            </td>
            <td>{{ linha.fabrica }}</td>
            <td>
              <span class="processo-pill">{{ linha.processo }}</span>
            </td>
            <td class="produto-cell">{{ linha.produto }}</td>
            <td class="text-right numeric-cell">{{ formatarQuantidade(linha.qtd) }}</td>
            <td class="text-right valor-cell">{{ formatarMoedaBRL(linha.valorTotal) }}</td>
          </tr>
        </tbody>

        <tbody v-else>
          <tr>
            <td colspan="6" class="empty-cell">
              Nenhum dado consolidado encontrado para os filtros aplicados.
            </td>
          </tr>
        </tbody>

        <tfoot v-if="linhasConsolidadas.length > 0">
          <tr>
            <td colspan="4" class="total-label">Total Consolidado</td>
            <td class="text-right total-qtd">{{ formatarQuantidade(totalQuantidade) }}</td>
            <td class="text-right total-valor">{{ formatarMoedaBRL(totalValor) }}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>

<style scoped>
.table-card {
  background: var(--card-bg, #ffffff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: var(--radius-lg, 16px);
  box-shadow: var(--shadow-sm, 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  overflow: hidden;
}

.table-header {
  padding: 20px 24px;
  border-bottom: 1px solid var(--border, #e2e8f0);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.table-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.table-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--primary-light, #eef2ff);
  color: var(--primary, #4f46e5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.table-title {
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
  margin: 0;
}

.table-subtitle {
  font-size: 0.8rem;
  color: var(--text-muted, #64748b);
  margin: 2px 0 0;
}

.table-responsive {
  width: 100%;
  overflow-x: auto;
}

.consolidated-table {
  width: 100%;
  border-collapse: collapse;
  min-width: 760px;
}

.consolidated-table th {
  background: #f8fafc;
  border-bottom: 1px solid var(--border, #e2e8f0);
  padding: 12px 18px;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  cursor: pointer;
  user-select: none;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.consolidated-table th:hover,
.consolidated-table th.active {
  background: #eef2ff;
  color: var(--primary, #4f46e5);
}

.sort-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: transparent;
  border: none;
  color: inherit;
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  cursor: pointer;
  padding: 0;
}

.sort-btn.align-right {
  justify-content: flex-end;
  width: 100%;
}

.sort-idle {
  opacity: 0.45;
}

.consolidated-table td {
  padding: 14px 18px;
  border-bottom: 1px solid #f1f5f9;
  font-size: 0.9rem;
  color: var(--text-main, #0f172a);
  vertical-align: middle;
}

.consolidated-table tbody tr:hover {
  background: #f8fafc;
}

.text-left {
  text-align: left;
}

.text-right {
  text-align: right;
}

.brand-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.table-logo-wrap {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.table-logo-wrap :deep(.brand-logo-container) {
  width: 24px;
  height: 24px;
}

.brand-text {
  font-weight: 700;
}

.processo-pill {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 9999px;
  background: #eef2ff;
  color: #4338ca;
  font-size: 0.78rem;
  font-weight: 600;
}

.produto-cell {
  font-weight: 600;
}

.numeric-cell {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: #0e7490;
}

.valor-cell {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  color: var(--text-main, #0f172a);
}

.empty-cell {
  text-align: center;
  padding: 36px 18px !important;
  color: var(--text-muted, #64748b) !important;
}

.consolidated-table tfoot td {
  background: #f8fafc;
  border-top: 2px solid var(--border, #e2e8f0);
  border-bottom: none;
  padding: 14px 18px;
  font-weight: 800;
}

.total-label {
  color: var(--text-main, #0f172a);
  font-size: 0.9rem;
}

.total-qtd {
  font-variant-numeric: tabular-nums;
  color: #0e7490;
}

.total-valor {
  font-variant-numeric: tabular-nums;
  color: var(--primary, #4f46e5);
}
</style>
