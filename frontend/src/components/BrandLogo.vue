<script setup>
import { computed } from 'vue'
import { useRegistrosStore } from '../stores/registros'

const props = defineProps({
  marca: {
    type: String,
    required: true,
  },
})

const store = useRegistrosStore()

const marcaNormalizada = computed(() => {
  return (props.marca || '').trim().toUpperCase()
})

const logoUrl = computed(() => {
  return store.logosMarcas ? store.logosMarcas[marcaNormalizada.value] || null : null
})

const iniciais = computed(() => {
  const limpo = marcaNormalizada.value.replace(/[^A-Z0-9\s]/g, '')
  const partes = limpo.split(/\s+/).filter(Boolean)
  if (partes.length === 0) return 'MK'
  if (partes.length === 1) return partes[0].slice(0, 2)
  return (partes[0][0] + partes[1][0]).slice(0, 2)
})
</script>

<template>
  <div class="brand-logo-container" :title="marca">
    <img v-if="logoUrl" :src="logoUrl" :alt="marca" class="brand-logo-img" />
    <div v-else class="brand-monogram-badge">
      <span>{{ iniciais }}</span>
    </div>
  </div>
</template>

<style scoped>
.brand-logo-container {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: transparent;
}

.brand-logo-img {
  max-width: 100%;
  max-height: 26px;
  width: auto;
  height: auto;
  object-fit: contain;
  display: block;
  background: transparent;
}

.brand-monogram-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 20px;
  border-radius: 4px;
  background: #f1f5f9;
  border: 1px solid #cbd5e1;
  color: #334155;
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.4px;
}
</style>
