<script setup>
import { computed, ref } from 'vue'
import { PieChart, Factory, Layers, Award } from 'lucide-vue-next'
import BrandLogo from '../BrandLogo.vue'
import { formatarMoedaBRL, formatarQuantidade } from './dashboardMockData'

const props = defineProps({
  registros: {
    type: Array,
    default: () => [],
  },
})

const PIE_PALETTE = [
  '#4f46e5',
  '#06b6d4',
  '#8b5cf6',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#3b82f6',
  '#14b8a6',
]

const marcaPieMetrica = ref('valor') // 'valor' | 'qtd'
const marcaHovered = ref(null)
const fabricaHovered = ref(null)
const topProdutosOrdenacao = ref('valor') // 'valor' | 'qtd'

function agruparPor(lista, campo) {
  const mapa = new Map()

  for (const item of lista) {
    const chave = item[campo] || 'Não informado'
    const atual = mapa.get(chave) || { nome: chave, valor: 0, qtd: 0, count: 0 }
    atual.valor += Number(item.valorTotal) || 0
    atual.qtd += Number(item.qtd) || 0
    atual.count += 1
    mapa.set(chave, atual)
  }

  return Array.from(mapa.values())
}

function prepararSerie(lista, campo, sortKey = 'valor', limite = null) {
  const agrupado = agruparPor(lista, campo).sort((a, b) => b[sortKey] - a[sortKey])
  const itens = limite ? agrupado.slice(0, limite) : agrupado
  const maxValor = Math.max(...itens.map((i) => i.valor), 1)
  const maxQtd = Math.max(...itens.map((i) => i.qtd), 1)
  const somaValor = agrupado.reduce((acc, i) => acc + i.valor, 0)
  const somaQtd = agrupado.reduce((acc, i) => acc + i.qtd, 0)

  return itens.map((item) => ({
    ...item,
    pctValor: (item.valor / maxValor) * 100,
    pctQtd: (item.qtd / maxQtd) * 100,
    shareValor: somaValor > 0 ? (item.valor / somaValor) * 100 : 0,
    shareQtd: somaQtd > 0 ? (item.qtd / somaQtd) * 100 : 0,
  }))
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  }
}

function criarFatiaSvg(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, endAngle)
  const end = polarToCartesian(cx, cy, r, startAngle)
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1'
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`
}

const serieMarcas = computed(() => prepararSerie(props.registros, 'marca', marcaPieMetrica.value))

const fatiasPizzaMarcas = computed(() => {
  const metrica = marcaPieMetrica.value
  const itens = serieMarcas.value
  const total = itens.reduce((acc, i) => acc + i[metrica], 0)
  let anguloAtual = 0

  return itens.map((item, idx) => {
    const proporcao = total > 0 ? item[metrica] / total : 0
    const angulo = proporcao * 360
    const startAngle = anguloAtual
    const endAngle = anguloAtual + angulo
    anguloAtual = endAngle

    return {
      ...item,
      cor: PIE_PALETTE[idx % PIE_PALETTE.length],
      percentual: proporcao * 100,
      isFullCircle: itens.length === 1 || proporcao >= 0.9999,
      path: angulo > 0 ? criarFatiaSvg(100, 100, 88, startAngle, endAngle) : '',
    }
  })
})

const marcaResumoAtiva = computed(() => {
  if (marcaHovered.value) {
    return fatiasPizzaMarcas.value.find((f) => f.nome === marcaHovered.value) || null
  }
  return fatiasPizzaMarcas.value[0] || null
})

const serieFabricas = computed(() => prepararSerie(props.registros, 'fabrica', 'valor'))
const serieProcessos = computed(() => prepararSerie(props.registros, 'processo', 'qtd'))
const serieTopProdutos = computed(() =>
  prepararSerie(props.registros, 'produto', topProdutosOrdenacao.value, 7),
)

function nomeCurtoFabrica(nome) {
  const str = String(nome || '')
  return str.length > 18 ? `${str.slice(0, 16)}…` : str
}
</script>

<template>
  <div class="charts-grid">
    <!-- 1. Valor e Quantidade por Marca (Gráfico de Pizza) -->
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-title-wrap">
          <div class="chart-icon icon-indigo">
            <PieChart :size="18" />
          </div>
          <div>
            <h3 class="chart-title">Valor e Quantidade por Marca</h3>
            <p class="chart-subtitle">Participação percentual por marca (Gráfico de Pizza)</p>
          </div>
        </div>

        <div class="toggle-group" role="group" aria-label="Métrica da pizza por marca">
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: marcaPieMetrica === 'valor' }"
            @click="marcaPieMetrica = 'valor'"
          >
            Por Valor
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: marcaPieMetrica === 'qtd' }"
            @click="marcaPieMetrica = 'qtd'"
          >
            Por Qtd
          </button>
        </div>
      </header>

      <div v-if="fatiasPizzaMarcas.length === 0" class="chart-empty">
        Sem dados para os filtros selecionados.
      </div>

      <div v-else class="pie-layout">
        <div class="pie-visual-col">
          <svg viewBox="0 0 200 200" class="pie-svg" role="img" aria-label="Gráfico de pizza por marca">
            <template v-for="fatia in fatiasPizzaMarcas" :key="fatia.nome">
              <circle
                v-if="fatia.isFullCircle"
                cx="100"
                cy="100"
                r="88"
                :fill="fatia.cor"
                class="pie-slice"
                :class="{ dimmed: marcaHovered && marcaHovered !== fatia.nome }"
                @mouseenter="marcaHovered = fatia.nome"
                @mouseleave="marcaHovered = null"
              />
              <path
                v-else-if="fatia.path"
                :d="fatia.path"
                :fill="fatia.cor"
                stroke="#ffffff"
                stroke-width="2"
                stroke-linejoin="round"
                class="pie-slice"
                :class="{
                  active: marcaHovered === fatia.nome,
                  dimmed: marcaHovered && marcaHovered !== fatia.nome,
                }"
                @mouseenter="marcaHovered = fatia.nome"
                @mouseleave="marcaHovered = null"
              />
            </template>
          </svg>

          <div v-if="marcaResumoAtiva" class="pie-focus-pill">
            <span class="pie-focus-dot" :style="{ backgroundColor: marcaResumoAtiva.cor }"></span>
            <span class="pie-focus-name">{{ marcaResumoAtiva.nome }}</span>
            <span class="pie-focus-pct">{{ marcaResumoAtiva.percentual.toFixed(1) }}%</span>
          </div>
        </div>

        <div class="pie-legend-list">
          <div
            v-for="fatia in fatiasPizzaMarcas"
            :key="fatia.nome"
            class="pie-legend-item"
            :class="{ active: marcaHovered === fatia.nome }"
            @mouseenter="marcaHovered = fatia.nome"
            @mouseleave="marcaHovered = null"
          >
            <div class="pie-legend-left">
              <span class="pie-color-swatch" :style="{ backgroundColor: fatia.cor }"></span>
              <span class="mini-logo-wrap">
                <BrandLogo :marca="fatia.nome" />
              </span>
              <span class="bar-name">{{ fatia.nome }}</span>
              <span class="share-badge">{{ fatia.percentual.toFixed(1) }}%</span>
            </div>
            <div class="pie-legend-metrics">
              <span class="metric-valor">{{ formatarMoedaBRL(fatia.valor) }}</span>
              <span class="metric-qtd">{{ formatarQuantidade(fatia.qtd) }} Kg/L</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 2. Valor e Quantidade por Fábrica (Gráfico de Barra em Pé) -->
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-title-wrap">
          <div class="chart-icon icon-blue">
            <Factory :size="18" />
          </div>
          <div>
            <h3 class="chart-title">Valor e Quantidade por Fábrica</h3>
            <p class="chart-subtitle">Colunas comparativas por unidade produtiva</p>
          </div>
        </div>
        <div class="chart-legend">
          <span class="legend-item"><i class="dot dot-indigo"></i>Valor (R$)</span>
          <span class="legend-item"><i class="dot dot-cyan"></i>Qtd (Kg/L)</span>
        </div>
      </header>

      <div v-if="serieFabricas.length === 0" class="chart-empty">
        Sem dados para os filtros selecionados.
      </div>

      <div v-else class="vbar-wrapper">
        <div class="vbar-plot">
          <!-- Linhas de grade horizontais -->
          <div class="vbar-gridlines" aria-hidden="true">
            <span class="gridline"></span>
            <span class="gridline"></span>
            <span class="gridline"></span>
            <span class="gridline"></span>
          </div>

          <div class="vbar-columns">
            <div
              v-for="item in serieFabricas"
              :key="item.nome"
              class="vbar-group"
              @mouseenter="fabricaHovered = item.nome"
              @mouseleave="fabricaHovered = null"
            >
              <!-- Tooltip ao passar o mouse -->
              <div v-if="fabricaHovered === item.nome" class="vbar-tooltip">
                <strong>{{ item.nome }}</strong>
                <span>{{ formatarMoedaBRL(item.valor) }}</span>
                <span>{{ formatarQuantidade(item.qtd) }} Kg/L</span>
              </div>

              <div class="vbar-pair">
                <div class="vbar-col-slot">
                  <div
                    class="vbar-bar vbar-indigo"
                    :style="{ height: `${Math.max(item.pctValor, 4)}%` }"
                    :title="`Valor: ${formatarMoedaBRL(item.valor)}`"
                  ></div>
                </div>
                <div class="vbar-col-slot">
                  <div
                    class="vbar-bar vbar-cyan"
                    :style="{ height: `${Math.max(item.pctQtd, 4)}%` }"
                    :title="`Quantidade: ${formatarQuantidade(item.qtd)} Kg/L`"
                  ></div>
                </div>
              </div>

              <div class="vbar-labels">
                <span class="vbar-name" :title="item.nome">{{ nomeCurtoFabrica(item.nome) }}</span>
                <span class="vbar-val">{{ formatarMoedaBRL(item.valor) }}</span>
                <span class="vbar-qtd">{{ formatarQuantidade(item.qtd) }} Kg/L</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 3. Consumo (Quantidade e Valor) por Processo -->
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-title-wrap">
          <div class="chart-icon icon-cyan">
            <Layers :size="18" />
          </div>
          <div>
            <h3 class="chart-title">Consumo por Processo</h3>
            <p class="chart-subtitle">Quantidade (Kg/L) e valor aplicado por etapa</p>
          </div>
        </div>
        <div class="chart-legend">
          <span class="legend-item"><i class="dot dot-cyan"></i>Qtd</span>
          <span class="legend-item"><i class="dot dot-indigo"></i>Valor</span>
        </div>
      </header>

      <div v-if="serieProcessos.length === 0" class="chart-empty">
        Sem dados para os filtros selecionados.
      </div>
      <div v-else class="bars-list">
        <div v-for="item in serieProcessos" :key="item.nome" class="bar-row">
          <div class="bar-row-top">
            <div class="bar-label-with-logo">
              <span class="bar-name">{{ item.nome }}</span>
              <span class="count-badge">{{ item.count }} mov.</span>
            </div>
            <div class="bar-metrics">
              <span class="metric-qtd-strong">{{ formatarQuantidade(item.qtd) }} Kg/L</span>
              <span class="metric-valor-sub">{{ formatarMoedaBRL(item.valor) }}</span>
            </div>
          </div>
          <div class="dual-track">
            <div class="track">
              <div class="fill fill-cyan" :style="{ width: `${item.pctQtd}%` }"></div>
            </div>
            <div class="track track-sm">
              <div class="fill fill-indigo" :style="{ width: `${item.pctValor}%` }"></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 4. Top Produtos por Valor e Quantidade -->
    <section class="chart-card">
      <header class="chart-header">
        <div class="chart-title-wrap">
          <div class="chart-icon icon-violet">
            <Award :size="18" />
          </div>
          <div>
            <h3 class="chart-title">Top Produtos</h3>
            <p class="chart-subtitle">Ranking dos insumos de maior impacto</p>
          </div>
        </div>

        <div class="toggle-group" role="group" aria-label="Ordenar top produtos">
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: topProdutosOrdenacao === 'valor' }"
            @click="topProdutosOrdenacao = 'valor'"
          >
            Por Valor
          </button>
          <button
            type="button"
            class="toggle-btn"
            :class="{ active: topProdutosOrdenacao === 'qtd' }"
            @click="topProdutosOrdenacao = 'qtd'"
          >
            Por Qtd
          </button>
        </div>
      </header>

      <div v-if="serieTopProdutos.length === 0" class="chart-empty">
        Sem dados para os filtros selecionados.
      </div>
      <div v-else class="bars-list">
        <div v-for="(item, idx) in serieTopProdutos" :key="item.nome" class="bar-row">
          <div class="bar-row-top">
            <div class="bar-label-with-logo">
              <span class="rank-badge">#{{ idx + 1 }}</span>
              <span class="bar-name" :title="item.nome">{{ item.nome }}</span>
            </div>
            <div class="bar-metrics">
              <span class="metric-valor">{{ formatarMoedaBRL(item.valor) }}</span>
              <span class="metric-qtd">{{ formatarQuantidade(item.qtd) }} Kg/L</span>
            </div>
          </div>
          <div class="dual-track">
            <div class="track">
              <div class="fill fill-violet" :style="{ width: `${item.pctValor}%` }"></div>
            </div>
            <div class="track track-sm">
              <div class="fill fill-cyan" :style="{ width: `${item.pctQtd}%` }"></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1024px) {
  .charts-grid {
    grid-template-columns: 1fr;
  }
}

.chart-card {
  background: var(--card-bg, #ffffff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: var(--radius-lg, 16px);
  padding: 22px 24px;
  box-shadow: var(--shadow-sm, 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.chart-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.chart-title-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
}

.chart-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.icon-indigo {
  background: #eef2ff;
  color: #4f46e5;
}

.icon-blue {
  background: #eff6ff;
  color: #2563eb;
}

.icon-cyan {
  background: #ecfeff;
  color: #0891b2;
}

.icon-violet {
  background: #f5f3ff;
  color: #7c3aed;
}

.chart-title {
  font-size: 1.02rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
  margin: 0;
}

.chart-subtitle {
  font-size: 0.8rem;
  color: var(--text-muted, #64748b);
  margin: 2px 0 0;
}

.chart-legend {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted, #64748b);
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
}

.dot-indigo {
  background: #4f46e5;
}

.dot-cyan {
  background: #06b6d4;
}

.toggle-group {
  display: inline-flex;
  background: #f1f5f9;
  padding: 3px;
  border-radius: 9px;
  border: 1px solid var(--border, #e2e8f0);
}

.toggle-btn {
  border: none;
  background: transparent;
  color: var(--text-muted, #64748b);
  font-size: 0.76rem;
  font-weight: 700;
  padding: 5px 10px;
  border-radius: 7px;
  cursor: pointer;
  transition: all 0.15s ease;
}

.toggle-btn.active {
  background: #ffffff;
  color: var(--primary, #4f46e5);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.chart-empty {
  padding: 36px 16px;
  text-align: center;
  color: var(--text-muted, #64748b);
  font-size: 0.9rem;
  background: #f8fafc;
  border-radius: 12px;
  border: 1px dashed var(--border, #e2e8f0);
}

/* Gráfico de Pizza (Marcas) */
.pie-layout {
  display: grid;
  grid-template-columns: 185px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
}

@media (max-width: 640px) {
  .pie-layout {
    grid-template-columns: 1fr;
    justify-items: center;
  }
}

.pie-visual-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.pie-svg {
  width: 176px;
  height: 176px;
  overflow: visible;
  filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.08));
}

.pie-slice {
  cursor: pointer;
  transform-origin: 100px 100px;
  transition: transform 0.18s ease, opacity 0.18s ease;
}

.pie-slice.active {
  transform: scale(1.045);
}

.pie-slice.dimmed {
  opacity: 0.45;
}

.pie-focus-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 9999px;
  background: #f8fafc;
  border: 1px solid var(--border, #e2e8f0);
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
}

.pie-focus-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.pie-focus-pct {
  color: var(--primary, #4f46e5);
}

.pie-legend-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}

.pie-legend-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: #f8fafc;
  cursor: pointer;
  transition: all 0.15s ease;
}

.pie-legend-item.active,
.pie-legend-item:hover {
  background: #eef2ff;
  border-color: #c7d2fe;
}

.pie-legend-left {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.pie-color-swatch {
  width: 10px;
  height: 10px;
  border-radius: 3px;
  flex-shrink: 0;
}

.pie-legend-metrics {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex-shrink: 0;
  line-height: 1.25;
}

/* Gráfico de Barra em Pé (Fábricas) */
.vbar-wrapper {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  flex: 1;
}

.vbar-plot {
  position: relative;
  padding-top: 12px;
}

.vbar-gridlines {
  position: absolute;
  top: 12px;
  left: 0;
  right: 0;
  height: 170px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.gridline {
  width: 100%;
  border-top: 1px dashed #e2e8f0;
}

.vbar-columns {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(90px, 1fr));
  gap: 14px;
  align-items: end;
}

.vbar-group {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.vbar-tooltip {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translate(-50%, -100%);
  background: #0f172a;
  color: #ffffff;
  padding: 7px 10px;
  border-radius: 8px;
  font-size: 0.74rem;
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
  z-index: 10;
  box-shadow: 0 8px 18px rgba(15, 23, 42, 0.22);
  pointer-events: none;
}

.vbar-pair {
  height: 170px;
  width: 100%;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 7px;
  padding: 0 6px;
  border-bottom: 1.5px solid #cbd5e1;
}

.vbar-col-slot {
  width: 22px;
  height: 100%;
  display: flex;
  align-items: flex-end;
}

.vbar-bar {
  width: 100%;
  border-radius: 6px 6px 0 0;
  transition: height 0.35s ease, filter 0.18s ease;
  cursor: pointer;
}

.vbar-group:hover .vbar-bar {
  filter: brightness(1.08);
}

.vbar-indigo {
  background: linear-gradient(180deg, #6366f1 0%, #4f46e5 100%);
}

.vbar-cyan {
  background: linear-gradient(180deg, #22d3ee 0%, #06b6d4 100%);
}

.vbar-labels {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
  width: 100%;
}

.vbar-name {
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.vbar-val {
  font-size: 0.74rem;
  font-weight: 700;
  color: #4f46e5;
}

.vbar-qtd {
  font-size: 0.71rem;
  font-weight: 600;
  color: #0891b2;
}

/* Barras horizontais (Processo & Top Produtos) */
.bars-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.bar-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bar-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.bar-label-with-logo {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.mini-logo-wrap {
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.mini-logo-wrap :deep(.brand-logo-container) {
  width: 20px;
  height: 20px;
}

.bar-name {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-main, #0f172a);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.share-badge,
.count-badge,
.rank-badge {
  font-size: 0.71rem;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 9999px;
  flex-shrink: 0;
}

.share-badge {
  background: #eef2ff;
  color: #4f46e5;
}

.count-badge {
  background: #ecfeff;
  color: #0e7490;
}

.rank-badge {
  background: #f5f3ff;
  color: #6d28d9;
}

.bar-metrics {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-shrink: 0;
}

.metric-valor {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
}

.metric-qtd {
  font-size: 0.75rem;
  font-weight: 600;
  color: #0891b2;
}

.metric-qtd-strong {
  font-size: 0.86rem;
  font-weight: 700;
  color: #0e7490;
}

.metric-valor-sub {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted, #64748b);
}

.dual-track {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.track {
  width: 100%;
  height: 8px;
  background: #f1f5f9;
  border-radius: 9999px;
  overflow: hidden;
}

.track-sm {
  height: 5px;
}

.fill {
  height: 100%;
  border-radius: 9999px;
  transition: width 0.35s ease;
}

.fill-indigo {
  background: linear-gradient(90deg, #6366f1, #4f46e5);
}

.fill-cyan {
  background: linear-gradient(90deg, #22d3ee, #06b6d4);
}

.fill-violet {
  background: linear-gradient(90deg, #8b5cf6, #6366f1);
}
</style>
