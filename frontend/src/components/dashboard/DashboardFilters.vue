<script setup>
import { computed } from 'vue'
import { Filter, RotateCcw, Search, X } from 'lucide-vue-next'

const props = defineProps({
  modelValue: {
    type: Object,
    required: true,
  },
  marcas: {
    type: Array,
    default: () => [],
  },
  fabricas: {
    type: Array,
    default: () => [],
  },
  processos: {
    type: Array,
    default: () => [],
  },
  produtos: {
    type: Array,
    default: () => [],
  },
  totalFiltrado: {
    type: Number,
    default: 0,
  },
  totalGeral: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits(['update:modelValue', 'limpar'])

const temFiltroAtivo = computed(() => {
  const f = props.modelValue
  return Boolean(
    f.dataInicio || f.dataFim || f.marca || f.fabrica || f.processo || (f.produto && f.produto.trim()),
  )
})

const atualizarCampo = (campo, valor) => {
  emit('update:modelValue', {
    ...props.modelValue,
    [campo]: valor,
  })
}
</script>

<template>
  <div class="filters-card">
    <div class="filters-header">
      <div class="filters-title-group">
        <div class="filters-icon-badge">
          <Filter :size="16" />
        </div>
        <div>
          <h2 class="filters-title">Filtros Analíticos</h2>
          <p class="filters-subtitle">
            Exibindo <strong>{{ totalFiltrado }}</strong> de <strong>{{ totalGeral }}</strong> registros
          </p>
        </div>
      </div>

      <button
        type="button"
        class="btn-clear-filters"
        :class="{ active: temFiltroAtivo }"
        :disabled="!temFiltroAtivo"
        @click="emit('limpar')"
      >
        <RotateCcw :size="15" />
        <span>Limpar Filtros</span>
      </button>
    </div>

    <div class="filters-grid">
      <div class="filter-field">
        <label for="filtro-data-inicio" class="filter-label">Período (De)</label>
        <input
          id="filtro-data-inicio"
          type="date"
          class="filter-control"
          :value="modelValue.dataInicio"
          @input="atualizarCampo('dataInicio', $event.target.value)"
        />
      </div>

      <div class="filter-field">
        <label for="filtro-data-fim" class="filter-label">Período (Até)</label>
        <input
          id="filtro-data-fim"
          type="date"
          class="filter-control"
          :value="modelValue.dataFim"
          @input="atualizarCampo('dataFim', $event.target.value)"
        />
      </div>

      <div class="filter-field">
        <label for="filtro-marca" class="filter-label">Marca</label>
        <select
          id="filtro-marca"
          class="filter-control"
          :value="modelValue.marca"
          @change="atualizarCampo('marca', $event.target.value)"
        >
          <option value="">Todas as marcas</option>
          <option v-for="marca in marcas" :key="marca" :value="marca">
            {{ marca }}
          </option>
        </select>
      </div>

      <div class="filter-field">
        <label for="filtro-fabrica" class="filter-label">Fábrica</label>
        <select
          id="filtro-fabrica"
          class="filter-control"
          :value="modelValue.fabrica"
          @change="atualizarCampo('fabrica', $event.target.value)"
        >
          <option value="">Todas as fábricas</option>
          <option v-for="fabrica in fabricas" :key="fabrica" :value="fabrica">
            {{ fabrica }}
          </option>
        </select>
      </div>

      <div class="filter-field">
        <label for="filtro-processo" class="filter-label">Processo</label>
        <select
          id="filtro-processo"
          class="filter-control"
          :value="modelValue.processo"
          @change="atualizarCampo('processo', $event.target.value)"
        >
          <option value="">Todos os processos</option>
          <option v-for="processo in processos" :key="processo" :value="processo">
            {{ processo }}
          </option>
        </select>
      </div>

      <div class="filter-field">
        <label for="filtro-produto" class="filter-label">Produtos</label>
        <div class="search-input-wrap">
          <Search :size="14" class="search-icon" />
          <input
            id="filtro-produto"
            type="text"
            list="dashboard-produtos-list"
            class="filter-control search-control"
            placeholder="Buscar produto..."
            :value="modelValue.produto"
            @input="atualizarCampo('produto', $event.target.value)"
          />
          <button
            v-if="modelValue.produto"
            type="button"
            class="clear-input-btn"
            title="Limpar busca de produto"
            @click="atualizarCampo('produto', '')"
          >
            <X :size="13" />
          </button>
        </div>
        <datalist id="dashboard-produtos-list">
          <option v-for="prod in produtos" :key="prod" :value="prod" />
        </datalist>
      </div>
    </div>
  </div>
</template>

<style scoped>
.filters-card {
  background: var(--card-bg, #ffffff);
  border: 1px solid var(--border, #e2e8f0);
  border-radius: var(--radius-lg, 16px);
  padding: 14px 18px;
  box-shadow: var(--shadow-sm, 0 1px 2px 0 rgba(0, 0, 0, 0.05));
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.filters-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.filters-title-group {
  display: flex;
  align-items: center;
  gap: 10px;
}

.filters-icon-badge {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  background: var(--primary-light, #eef2ff);
  color: var(--primary, #4f46e5);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.filters-title {
  font-size: 0.94rem;
  font-weight: 700;
  color: var(--text-main, #0f172a);
  margin: 0;
}

.filters-subtitle {
  font-size: 0.78rem;
  color: var(--text-muted, #64748b);
  margin: 1px 0 0;
}

.btn-clear-filters {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid var(--border, #e2e8f0);
  background: #f8fafc;
  color: var(--text-muted, #64748b);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.18s ease;
}

.btn-clear-filters.active {
  background: var(--primary-light, #eef2ff);
  border-color: #c7d2fe;
  color: var(--primary, #4f46e5);
}

.btn-clear-filters.active:hover {
  background: #e0e7ff;
  border-color: #a5b4fc;
}

.btn-clear-filters:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.filters-grid {
  display: grid;
  grid-template-columns:
    minmax(120px, 0.95fr)
    minmax(120px, 0.95fr)
    minmax(110px, 0.9fr)
    minmax(130px, 1.1fr)
    minmax(130px, 1.1fr)
    minmax(145px, 1.25fr);
  gap: 10px;
  align-items: end;
}

@media (max-width: 1150px) {
  .filters-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .filters-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 460px) {
  .filters-grid {
    grid-template-columns: 1fr;
  }
}

.filter-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.filter-label {
  font-size: 0.7rem;
  font-weight: 700;
  color: var(--text-muted, #64748b);
  text-transform: uppercase;
  letter-spacing: 0.35px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.filter-control {
  width: 100%;
  height: 34px;
  padding: 0 9px;
  border-radius: 8px;
  border: 1px solid var(--border, #e2e8f0);
  background: #f8fafc;
  color: var(--text-main, #0f172a);
  font-size: 0.82rem;
  font-weight: 500;
  outline: none;
  min-width: 0;
  transition: border-color 0.18s ease, box-shadow 0.18s ease, background-color 0.18s ease;
}

.filter-control:focus {
  background: #ffffff;
  border-color: var(--border-focus, #818cf8);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.14);
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-icon {
  position: absolute;
  left: 9px;
  color: var(--text-light, #94a3b8);
  pointer-events: none;
}

.search-control {
  padding-left: 29px;
  padding-right: 26px;
}

.clear-input-btn {
  position: absolute;
  right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 5px;
  border: none;
  background: transparent;
  color: var(--text-muted, #64748b);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.clear-input-btn:hover {
  background: #e2e8f0;
  color: var(--text-main, #0f172a);
}
</style>
