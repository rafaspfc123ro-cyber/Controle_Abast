<script setup>
import LancamentoForm from '../components/LancamentoForm.vue'
</script>

<template>
  <div class="form-page">
    <div class="page-header">
      <h1 class="page-title">Destinação de Resíduos Químicos</h1>
      <p class="page-subtitle">
        Controle e registro de descarte de resíduos químicos por marca e célula de produção
      </p>
    </div>

    <div class="modern-card form-container">
      <LancamentoForm tipo="Resíduo" />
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
