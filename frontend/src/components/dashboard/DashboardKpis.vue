<script setup>
import { DollarSign, Scale, FlaskConical, Factory } from 'lucide-vue-next'
import { formatarMoedaBRL, formatarQuantidade } from './dashboardMockData'

defineProps({
  valorTotal: {
    type: Number,
    default: 0,
  },
  quantidadeTotal: {
    type: Number,
    default: 0,
  },
  totalProdutos: {
    type: Number,
    default: 0,
  },
  totalProcessos: {
    type: Number,
    default: 0,
  },
  totalFabricas: {
    type: Number,
    default: 0,
  },
  totalRegistros: {
    type: Number,
    default: 0,
  },
})
</script>

<template>
  <div class="kpi-grid">
    <!-- KPI 1: Valor Total (R$) -->
    <div class="kpi-card kpi-indigo">
      <div class="kpi-top">
        <span class="kpi-label">Valor Total (R$)</span>
        <div class="kpi-icon-box icon-indigo">
          <DollarSign :size="20" />
        </div>
      </div>
      <div class="kpi-value">{{ formatarMoedaBRL(valorTotal) }}</div>
      <div class="kpi-meta">{{ totalRegistros }} movimentação(ões) filtrada(s)</div>
    </div>

    <!-- KPI 2: Quantidade Total -->
    <div class="kpi-card kpi-cyan">
      <div class="kpi-top">
        <span class="kpi-label">Quantidade Total</span>
        <div class="kpi-icon-box icon-cyan">
          <Scale :size="20" />
        </div>
      </div>
      <div class="kpi-value">{{ formatarQuantidade(quantidadeTotal) }} <span class="kpi-unit">Kg/L</span></div>
      <div class="kpi-meta">Volume total movimentado no período</div>
    </div>

    <!-- KPI 3: Total de Produtos Movimentados -->
    <div class="kpi-card kpi-emerald">
      <div class="kpi-top">
        <span class="kpi-label">Produtos Movimentados</span>
        <div class="kpi-icon-box icon-emerald">
          <FlaskConical :size="20" />
        </div>
      </div>
      <div class="kpi-value">{{ totalProdutos }}</div>
      <div class="kpi-meta">Insumos químicos distintos ativos</div>
    </div>

    <!-- KPI 4: Total de Processos / Fábricas Atendidas -->
    <div class="kpi-card kpi-violet">
      <div class="kpi-top">
        <span class="kpi-label">Processos / Fábricas</span>
        <div class="kpi-icon-box icon-violet">
          <Factory :size="20" />
        </div>
      </div>
      <div class="kpi-value">
        {{ totalProcessos }} <span class="kpi-sep">/</span> {{ totalFabricas }}
      </div>
      <div class="kpi-meta">
        {{ totalProcessos }} processo(s) · {{ totalFabricas }} fábrica(s) atendida(s)
      </div>
    </div>
  </div>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
}

@media (max-width: 1150px) {
  .kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .kpi-grid {
    grid-template-columns: 1fr;
  }
}

.kpi-card {
  background: var(--card-bg, #ffffff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: var(--radius-lg, 16px);
  padding: 20px 22px;
  box-shadow: var(--shadow-sm, 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  display: flex;
  flex-direction: column;
  gap: 10px;
  position: relative;
  overflow: hidden;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.kpi-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md, 0 4px 12px rgba(15, 23, 42, 0.08));
}

.kpi-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
}

.kpi-indigo::before {
  background: linear-gradient(90deg, #6366f1, #4f46e5);
}

.kpi-cyan::before {
  background: linear-gradient(90deg, #06b6d4, #0284c7);
}

.kpi-emerald::before {
  background: linear-gradient(90deg, #10b981, #059669);
}

.kpi-violet::before {
  background: linear-gradient(90deg, #8b5cf6, #6366f1);
}

.kpi-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.kpi-label {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-muted, #64748b);
}

.kpi-icon-box {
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

.icon-cyan {
  background: #ecfeff;
  color: #0891b2;
}

.icon-emerald {
  background: #ecfdf5;
  color: #059669;
}

.icon-violet {
  background: #f5f3ff;
  color: #7c3aed;
}

.kpi-value {
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--text-main, #0f172a);
  letter-spacing: -0.5px;
  line-height: 1.2;
}

.kpi-unit {
  font-size: 0.9rem;
  font-weight: 700;
  color: var(--text-muted, #64748b);
}

.kpi-sep {
  color: var(--text-light, #94a3b8);
  font-weight: 600;
}

.kpi-meta {
  font-size: 0.8rem;
  color: var(--text-muted, #64748b);
}
</style>
