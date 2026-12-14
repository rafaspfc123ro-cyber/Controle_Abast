<script setup>
import { ref, computed, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import {
  Save,
  CheckCircle2,
  IdCard,
  DollarSign,
  Lock,
  AlertCircle,
  X,
  Loader2,
  List,
} from 'lucide-vue-next'
import { useRegistrosStore } from '../stores/registros'

const props = defineProps({
  tipo: {
    type: String,
    required: true,
    validator: (v) => ['Abastecimento', 'Resíduo'].includes(v),
  },
  compact: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['cancel', 'saved'])

const router = useRouter()
const store = useRegistrosStore()

const isResiduo = computed(() => props.tipo === 'Resíduo')

const obterDataHoje = () => {
  const d = new Date()
  const ano = d.getFullYear()
  const mes = String(d.getMonth() + 1).padStart(2, '0')
  const dia = String(d.getDate()).padStart(2, '0')
  return `${ano}-${mes}-${dia}`
}

const isCampoPreenchido = (valor) => {
  if (valor === null || valor === undefined) return false
  if (typeof valor === 'string') return valor.trim().length > 0
  return String(valor).length > 0
}

const form = ref({
  data: obterDataHoje(),
  marca: '',
  celula: '',
  processo: '',
  produto: '',
  quantidade: '',
})

const sucesso = ref(false)
const modalCrachaAberto = ref(false)
const crachaTemp = ref('')
const erroCracha = ref('')
const inputCrachaRef = ref(null)

const fecharModalCracha = () => {
  modalCrachaAberto.value = false
  crachaTemp.value = ''
  erroCracha.value = ''
}

const formatarMoeda = (valor) => {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0)
}

const cadastrosFaltantes = computed(() => {
  const faltantes = []
  if (!store.marcas.length) faltantes.push('Marcas')
  if (!store.celulas.length) faltantes.push('Células')
  if (!store.produtos.length) faltantes.push('Produtos')
  return faltantes
})

const produtoSelecionado = computed(() => {
  if (!form.value.produto) return null
  return (
    store.produtos.find((p) => p.nome.toLowerCase() === form.value.produto.toLowerCase()) || null
  )
})

const valorUnitario = computed(() => {
  return produtoSelecionado.value ? Number(produtoSelecionado.value.valor) : 0
})

const custoTotalCalculado = computed(() => {
  const qtd = Number(form.value.quantidade || 0)
  return qtd * valorUnitario.value
})

const validarCampos = () => {
  const marcaValida = store.marcas.some(
    (m) => m.toUpperCase() === String(form.value.marca || '').toUpperCase(),
  )
  const celulaValida = store.celulas.some(
    (c) => c.toUpperCase() === String(form.value.celula || '').toUpperCase(),
  )
  const produtoValido = store.produtos.some(
    (p) => p.nome.toLowerCase() === String(form.value.produto || '').toLowerCase(),
  )
  const processoValido =
    store.processos.length === 0 ||
    store.processos.some(
      (p) => p.toUpperCase() === String(form.value.processo || '').toUpperCase(),
    )
  const qtdNum = Number(form.value.quantidade)
  return (
    Boolean(form.value.data) &&
    marcaValida &&
    celulaValida &&
    processoValido &&
    produtoValido &&
    Number.isFinite(qtdNum) &&
    qtdNum >= 0.001 &&
    qtdNum <= 10000
  )
}

const solicitarCracha = () => {
  if (!validarCampos()) return
  crachaTemp.value = ''
  erroCracha.value = ''
  modalCrachaAberto.value = true
  nextTick(() => {
    inputCrachaRef.value?.focus()
  })
}

const confirmarCrachaESalvar = async () => {
  const crachaLimpo = (crachaTemp.value || '').trim()
  if (!crachaLimpo) {
    erroCracha.value = 'Por favor, digite ou aproxime o crachá do operador para salvar.'
    nextTick(() => inputCrachaRef.value?.focus())
    return
  }

  erroCracha.value = ''

  const [ano, mes, dia] = form.value.data.split('-')
  const dataFormatada = `${dia}/${mes}/${ano}`
  const horaAtual = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const qtdNum = Number(form.value.quantidade)

  const res = await store.adicionarRegistro({
    tipo: props.tipo,
    dataHora: `${dataFormatada} ${horaAtual}`,
    cracha: crachaLimpo,
    marca: form.value.marca,
    celula: form.value.celula.trim().toUpperCase(),
    processo: form.value.processo ? form.value.processo.trim().toUpperCase() : null,
    produto: form.value.produto.trim(),
    qtd: qtdNum,
    valorUnitario: valorUnitario.value,
    valorTotal: custoTotalCalculado.value,
    nome: `Crachá ${crachaLimpo}`,
  })

  if (!res.ok) {
    erroCracha.value = res.msg || 'Erro ao salvar lançamento. Tente novamente.'
    return
  }

  sucesso.value = true
  emit('saved', res.data)

  const marcaAtual = form.value.marca
  const celulaAtual = form.value.celula
  const processoAtual = form.value.processo
  form.value = {
    data: form.value.data || obterDataHoje(),
    marca: marcaAtual,
    celula: celulaAtual,
    processo: processoAtual,
    produto: '',
    quantidade: '',
  }

  fecharModalCracha()

  setTimeout(() => {
    sucesso.value = false
  }, 4000)
}
</script>

<template>
  <div class="lancamento-form-wrap">
    <div v-if="sucesso" class="alert-success">
      <CheckCircle2 :size="20" />
      <div>
        <strong>
          {{
            isResiduo
              ? 'Resíduo químico registrado com sucesso!'
              : 'Abastecimento lançado com sucesso!'
          }}
        </strong>
        <span> Registro salvo e totais recalculados.</span>
      </div>
    </div>

    <div v-if="cadastrosFaltantes.length > 0" class="alert-danger">
      <AlertCircle :size="20" />
      <div>
        <strong>Cadastros pendentes: {{ cadastrosFaltantes.join(', ') }}.</strong>
        <span>
          É necessário pré-cadastrar esses itens antes de registrar lançamentos.
          <router-link
            v-if="store.isAdmin"
            to="/cadastros"
            style="text-decoration: underline; color: inherit; font-weight: 700"
          >
            Ir para Configurações
          </router-link>
        </span>
      </div>
    </div>

    <div v-if="produtoSelecionado" class="cost-box-wrapper">
      <div class="cost-mini-box" :class="{ 'cost-mini-amber': isResiduo }">
        <div class="mini-box-header">
          <div class="mini-box-icon" :class="{ 'mini-box-icon-amber': isResiduo }">
            <DollarSign :size="15" />
          </div>
          <span class="mini-box-title">
            {{ isResiduo ? 'Custo Estimado do Resíduo' : 'Custo Total do Abastecimento' }}
          </span>
        </div>
        <div class="mini-box-value" :class="{ 'mini-box-value-amber': isResiduo }">
          {{ formatarMoeda(custoTotalCalculado) }}
        </div>
        <div class="mini-box-footer">
          <span class="mini-box-calc">
            {{ form.quantidade || '0' }} Kg/L × {{ formatarMoeda(valorUnitario) }}
          </span>
          <span class="mini-box-sep">•</span>
          <span class="mini-box-unit">
            Unitário: <strong>{{ formatarMoeda(valorUnitario) }}</strong>
          </span>
        </div>
      </div>
    </div>

    <form @submit.prevent="solicitarCracha" class="modern-form">
      <div class="form-grid">
        <div class="input-group">
          <label>{{ isResiduo ? 'Data do Resíduo' : 'Data do Abastecimento' }}</label>
          <input
            type="date"
            v-model="form.data"
            :max="obterDataHoje()"
            :class="['modern-input', { 'input-filled': isCampoPreenchido(form.data) }]"
            required
          />
        </div>

        <div class="input-group">
          <label>Crachá do Operador</label>
          <div class="cracha-lock-badge" :class="{ 'cracha-lock-amber': isResiduo }">
            <Lock :size="14" />
            <span>Solicitado ao clicar em Salvar</span>
          </div>
        </div>
      </div>

      <div class="form-grid">
        <div class="input-group">
          <div class="label-with-link">
            <label>Marca</label>
            <router-link
              v-if="!compact && store.isAdmin"
              to="/cadastros?tipo=marcas"
              class="link-manage"
            >
              + Gerenciar
            </router-link>
          </div>
          <select
            v-model="form.marca"
            :class="['modern-input', { 'input-filled': isCampoPreenchido(form.marca) }]"
            :disabled="store.marcas.length === 0"
            required
          >
            <option value="" disabled>
              {{ store.marcas.length ? 'Selecione a marca...' : 'Nenhuma marca cadastrada' }}
            </option>
            <option v-for="m in store.marcas" :key="m" :value="m">{{ m }}</option>
          </select>
        </div>

        <div class="input-group">
          <div class="label-with-link">
            <label>Célula de Produção</label>
            <router-link
              v-if="!compact && store.isAdmin"
              to="/cadastros?tipo=celulas"
              class="link-manage"
            >
              + Gerenciar
            </router-link>
          </div>
          <select
            v-model="form.celula"
            :class="['modern-input', { 'input-filled': isCampoPreenchido(form.celula) }]"
            :disabled="store.celulas.length === 0"
            required
          >
            <option value="" disabled>
              {{ store.celulas.length ? 'Selecione a célula...' : 'Nenhuma célula cadastrada' }}
            </option>
            <option v-for="c in store.celulas" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>

        <div class="input-group">
          <div class="label-with-link">
            <label>Processo</label>
            <router-link
              v-if="!compact && store.isAdmin"
              to="/cadastros?tipo=processos"
              class="link-manage"
            >
              + Gerenciar
            </router-link>
          </div>
          <select
            v-model="form.processo"
            :class="['modern-input', { 'input-filled': isCampoPreenchido(form.processo) }]"
            :disabled="store.processos.length === 0"
            :required="store.processos.length > 0"
          >
            <option value="" disabled>
              {{
                store.processos.length ? 'Selecione o processo...' : 'Nenhum processo cadastrado'
              }}
            </option>
            <option v-for="proc in store.processos" :key="proc" :value="proc">{{ proc }}</option>
          </select>
        </div>
      </div>

      <div class="form-grid">
        <div class="input-group">
          <div class="label-with-link">
            <label>Produto Químico</label>
            <router-link
              v-if="!compact && store.isAdmin"
              to="/cadastros?tipo=produtos"
              class="link-manage"
            >
              + Gerenciar
            </router-link>
          </div>
          <select
            v-model="form.produto"
            :class="['modern-input', { 'input-filled': isCampoPreenchido(form.produto) }]"
            :disabled="store.produtos.length === 0"
            required
          >
            <option value="" disabled>
              {{ store.produtos.length ? 'Selecione o produto...' : 'Nenhum produto cadastrado' }}
            </option>
            <option v-for="p in store.produtos" :key="p.id" :value="p.nome">
              {{ p.nome }} — {{ formatarMoeda(p.valor) }}
            </option>
          </select>
        </div>

        <div class="input-group">
          <label>{{ isResiduo ? 'Quantidade Descartada' : 'Quantidade Abastecida' }}</label>
          <div class="input-with-suffix">
            <input
              type="number"
              v-model="form.quantidade"
              :class="['modern-input', { 'input-filled': isCampoPreenchido(form.quantidade) }]"
              step="0.001"
              placeholder="0.000"
              min="0.001"
              max="10000"
              required
            />
            <span class="suffix" :class="{ 'suffix-filled': isCampoPreenchido(form.quantidade) }"
              >Kg / L</span
            >
          </div>
        </div>
      </div>

      <div class="form-actions">
        <button v-if="compact" type="button" @click="emit('cancel')" class="btn-secondary">
          Cancelar
        </button>
        <button v-else type="button" @click="router.push('/registros')" class="btn-secondary">
          <List :size="18" /> Ver Registros
        </button>
        <button
          type="submit"
          class="btn-primary"
          :class="{ 'btn-amber': isResiduo }"
          :disabled="cadastrosFaltantes.length > 0"
        >
          <Save :size="18" />
          {{ isResiduo ? 'Registrar Resíduo' : 'Registrar Abastecimento' }}
        </button>
      </div>
    </form>

    <Teleport to="body">
      <Transition name="fade">
        <div
          v-if="modalCrachaAberto"
          class="floating-modal-backdrop cracha-modal-backdrop"
          @click.self="fecharModalCracha"
          aria-modal="true"
          role="dialog"
        >
          <div class="cracha-modal-card">
            <div class="cracha-modal-header">
              <div
                class="cracha-modal-icon"
                :class="isResiduo ? 'icon-circle-residuo' : 'icon-circle-abast'"
              >
                <IdCard :size="24" />
              </div>
              <div class="cracha-modal-titles">
                <h3>Identificação do Operador</h3>
                <p>Aproxime ou digite o crachá para confirmar e salvar</p>
              </div>
              <button
                type="button"
                @click="fecharModalCracha"
                class="btn-close-modal"
                title="Cancelar"
              >
                <X :size="20" />
              </button>
            </div>

            <div class="cracha-resumo-box" :class="isResiduo ? 'resumo-residuo' : 'resumo-abast'">
              <div class="resumo-linha">
                <span class="resumo-label">Operação:</span>
                <span class="resumo-val font-bold">
                  {{ isResiduo ? 'Destinação de Resíduo' : 'Abastecimento Químico' }}
                </span>
              </div>
              <div class="resumo-linha">
                <span class="resumo-label">Produto:</span>
                <span class="resumo-val font-bold">{{ form.produto }}</span>
              </div>
              <div class="resumo-linha">
                <span class="resumo-label">Quantidade:</span>
                <span class="resumo-val font-bold">{{ form.quantidade }} Kg / L</span>
              </div>
              <div class="resumo-linha">
                <span class="resumo-label">Célula / Marca:</span>
                <span class="resumo-val text-muted">{{ form.celula }} • {{ form.marca }}</span>
              </div>
            </div>

            <form @submit.prevent="confirmarCrachaESalvar" class="cracha-form">
              <div class="input-group">
                <label class="label-cracha">Matrícula / Crachá / RFID *</label>
                <input
                  ref="inputCrachaRef"
                  type="text"
                  v-model="crachaTemp"
                  class="modern-input input-cracha-destaque"
                  :class="{ 'input-filled': isCampoPreenchido(crachaTemp) }"
                  placeholder="Digite a matrícula ou aproxime crachá/RFID..."
                  required
                  autofocus
                />
                <span class="field-hint-cracha"
                  >Pressione <strong>Enter</strong> ou clique em Confirmar para salvar</span
                >
              </div>

              <div v-if="erroCracha" class="alert-danger alert-cracha">
                <AlertCircle :size="16" />
                <span>{{ erroCracha }}</span>
              </div>

              <div class="cracha-modal-actions">
                <button
                  type="button"
                  @click="fecharModalCracha"
                  class="btn-secondary"
                  :disabled="store.loading"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  class="btn-primary"
                  :class="{ 'btn-amber': isResiduo }"
                  :disabled="store.loading"
                >
                  <Loader2 v-if="store.loading" :size="18" class="spin-icon" />
                  <CheckCircle2 v-else :size="18" />
                  {{ store.loading ? 'Salvando...' : 'Confirmar e Salvar' }}
                </button>
              </div>
            </form>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.lancamento-form-wrap {
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.cost-box-wrapper {
  display: flex;
  justify-content: flex-start;
}
.cost-mini-box {
  width: fit-content;
  min-width: 260px;
  max-width: 380px;
  background: #f8fafc;
  border: 1.5px solid #e2e8f0;
  border-left: 4px solid var(--primary);
  border-radius: var(--radius-md);
  padding: 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.cost-mini-box.cost-mini-amber {
  background: #fffbeb;
  border-color: #fde68a;
  border-left-color: #d97706;
}
.mini-box-header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.mini-box-icon {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: var(--primary-light);
  color: var(--primary);
  display: flex;
  align-items: center;
  justify-content: center;
}
.mini-box-icon-amber {
  background: #fef3c7;
  color: #d97706;
}
.mini-box-title {
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--text-muted);
  text-transform: uppercase;
  letter-spacing: 0.4px;
}
.mini-box-value {
  font-size: 1.35rem;
  font-weight: 800;
  color: var(--primary);
  line-height: 1.2;
}
.mini-box-value-amber {
  color: #b45309;
}
.mini-box-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.76rem;
  color: var(--text-muted);
  border-top: 1px solid #edf2f7;
  padding-top: 6px;
}
.label-with-link {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.link-manage {
  font-size: 0.75rem;
  color: var(--primary);
  text-decoration: none;
  font-weight: 600;
}
.input-with-suffix {
  position: relative;
  display: flex;
  align-items: center;
}
.input-with-suffix input {
  width: 100%;
  padding-right: 65px;
}
.input-with-suffix .suffix {
  position: absolute;
  right: 14px;
  font-weight: 700;
  font-size: 0.85rem;
  color: var(--text-muted);
}
.cracha-lock-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  background-color: #f8fafc;
  border: 1.5px dashed #cbd5e1;
  border-radius: var(--radius-md);
  color: #64748b;
  font-size: 0.86rem;
  font-weight: 600;
}
.cracha-lock-badge.cracha-lock-amber {
  background-color: #fffbeb;
  border-color: #fde68a;
  color: #b45309;
}
.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;
  padding-top: 18px;
  border-top: 1px solid var(--border);
}
.btn-amber {
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: white;
}
.cracha-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(4px);
}
.cracha-modal-card {
  background: white;
  border-radius: var(--radius-lg);
  width: 100%;
  max-width: 490px;
  padding: 28px;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.4);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.cracha-modal-header {
  display: flex;
  align-items: flex-start;
  gap: 14px;
}
.cracha-modal-icon {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.icon-circle-abast {
  background: #eef2ff;
  color: #4f46e5;
}
.icon-circle-residuo {
  background: #fef3c7;
  color: #d97706;
}
.btn-close-modal {
  margin-left: auto;
  background: none;
  border: none;
  color: #94a3b8;
  cursor: pointer;
}
.cracha-resumo-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: var(--radius-md);
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.resumo-abast {
  border-left: 4px solid #4f46e5;
}
.resumo-residuo {
  border-left: 4px solid #d97706;
}
.resumo-linha {
  display: flex;
  justify-content: space-between;
  font-size: 0.88rem;
}
.resumo-label {
  color: var(--text-muted);
}
.cracha-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.input-cracha-destaque {
  font-size: 1.15rem !important;
  font-weight: 700 !important;
  padding: 14px 18px !important;
  text-align: center;
}
.field-hint-cracha {
  display: block;
  font-size: 0.78rem;
  color: var(--text-muted);
  text-align: center;
  margin-top: 4px;
}
.cracha-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
