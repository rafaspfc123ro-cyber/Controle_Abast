<script setup>
import LancamentoForm from '../components/LancamentoForm.vue'
</script>

<template>
  <div class="form-page">
    <div class="page-header">
      <h1 class="page-title">Novo Abastecimento</h1>
      <p class="page-subtitle">
        Registro de abastecimento de insumos químicos para células de produção de calçados
      </p>
    </div>

    <div class="modern-card form-container">
      <LancamentoForm tipo="Abastecimento" />
    </div>
  </div>
</template>

<style scoped>
.form-page {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.form-container {
  width: 100%;
}
</style>
