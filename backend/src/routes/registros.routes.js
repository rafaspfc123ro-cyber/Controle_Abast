import { Router } from 'express'
import { AppDataSource } from '../database/data-source.js'
import { CelulaEntity } from '../database/entities/CelulaEntity.js'
import { MarcaEntity } from '../database/entities/MarcaEntity.js'
import { ProcessoEntity } from '../database/entities/ProcessoEntity.js'
import { ProdutoEntity } from '../database/entities/ProdutoEntity.js'
import { RegistroEntity } from '../database/entities/RegistroEntity.js'
import { requireAdmin, requireAuth } from '../middlewares/auth.js'
import { createRateLimiter } from '../middlewares/rateLimit.js'
import { identificarColaborador } from '../services/colaboradorService.js'

const router = Router()
const MAX_QTD_POR_LANCAMENTO = 10000
const postRegistroLimiter = createRateLimiter({ windowMs: 60_000, max: 60 })

function formatRegistro(entity) {
  return {
    id: entity.id,
    tipo: entity.tipo,
    dataHora: entity.dataHora,
    cracha: entity.cracha,
    matricula: entity.matricula || entity.cracha,
    nome: entity.nome,
    marca: entity.marca,
    celula: entity.celula,
    processo: entity.processo || null,
    produto: entity.produto,
    qtd: Number(entity.qtd),
    valorUnitario: Number(entity.valorUnitario),
    valorTotal: Number(entity.valorTotal),
  }
}

export function buildRegistroPayload(body, existing = {}) {
  const cracha = String(body.cracha ?? existing.cracha ?? '').trim()
  const celula = String(body.celula ?? existing.celula ?? '')
    .trim()
    .toUpperCase()
  const processoRaw = String(body.processo ?? existing.processo ?? '')
    .trim()
    .toUpperCase()
  const processo = processoRaw || null
  const produto = String(body.produto ?? existing.produto ?? '').trim()
  const marca = String(body.marca ?? existing.marca ?? '')
    .trim()
    .toUpperCase()
  const tipo = String(body.tipo ?? existing.tipo ?? '').trim()
  const dataHora = String(body.dataHora ?? existing.dataHora ?? '').trim()
  const qtd = Number(body.qtd ?? existing.qtd ?? 0)
  const valorUnitario = Number(body.valorUnitario ?? existing.valorUnitario ?? 0)
  const valorTotal = Number(body.valorTotal ?? existing.valorTotal ?? 0)
  const nome =
    String(body.nome ?? existing.nome ?? '').trim() || (cracha ? `Crachá ${cracha}` : '')
  const matricula = String(body.matricula ?? existing.matricula ?? '').trim() || null

  return {
    tipo,
    dataHora,
    cracha,
    matricula,
    nome,
    marca,
    celula,
    processo,
    produto,
    qtd,
    valorUnitario: Number.isFinite(valorUnitario) ? valorUnitario : 0,
    valorTotal: Number.isFinite(valorTotal) ? valorTotal : 0,
  }
}

export function isFutureDateBr(dataHora) {
  const match = String(dataHora || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/)
  if (!match) return false
  const [, dia, mes, ano] = match
  const informed = new Date(Number(ano), Number(mes) - 1, Number(dia))
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return informed.getTime() > today.getTime()
}

export function validateRegistro(payload) {
  if (!['Abastecimento', 'Resíduo'].includes(payload.tipo)) {
    return 'Campo "tipo" deve ser "Abastecimento" ou "Resíduo".'
  }
  if (!payload.dataHora) return 'Campo "dataHora" é obrigatório.'
  if (isFutureDateBr(payload.dataHora)) {
    return 'Não é permitido lançar registros com data futura.'
  }
  if (!payload.marca) return 'Campo "marca" é obrigatório.'
  if (!payload.celula) return 'Campo "celula" é obrigatório.'
  if (!payload.produto) return 'Campo "produto" é obrigatório.'
  if (!payload.cracha) return 'Campo "cracha" é obrigatório.'
  if (!/^\S{2,40}$/.test(payload.cracha)) {
    return 'Campo "cracha" inválido (informe entre 2 e 40 caracteres sem espaços).'
  }
  if (!Number.isFinite(payload.qtd) || payload.qtd < 0.001) {
    return 'Campo "qtd" deve ser um número maior ou igual a 0,001.'
  }
  if (payload.qtd > MAX_QTD_POR_LANCAMENTO) {
    return `Campo "qtd" não pode exceder ${MAX_QTD_POR_LANCAMENTO} por lançamento.`
  }
  return null
}

async function resolveRegisteredEntities(payload) {
  const marca = await AppDataSource.getRepository(MarcaEntity)
    .createQueryBuilder('m')
    .where('UPPER(m.nome) = UPPER(:marca)', { marca: payload.marca })
    .getOne()
  if (!marca) {
    return {
      error: `Marca "${payload.marca}" não está cadastrada. Selecione uma marca existente.`,
    }
  }

  const celula = await AppDataSource.getRepository(CelulaEntity)
    .createQueryBuilder('c')
    .where('UPPER(c.nome) = UPPER(:celula)', { celula: payload.celula })
    .getOne()
  if (!celula) {
    return {
      error: `Célula "${payload.celula}" não está cadastrada. Selecione uma célula existente.`,
    }
  }

  const produto = await AppDataSource.getRepository(ProdutoEntity)
    .createQueryBuilder('p')
    .where('LOWER(p.nome) = LOWER(:produto)', { produto: payload.produto })
    .getOne()
  if (!produto) {
    return {
      error: `Produto "${payload.produto}" não está cadastrado. Selecione um produto existente.`,
    }
  }

  let processoNome = null
  if (payload.processo) {
    const processo = await AppDataSource.getRepository(ProcessoEntity)
      .createQueryBuilder('proc')
      .where('UPPER(proc.nome) = UPPER(:processo)', { processo: payload.processo })
      .getOne()
    if (!processo) {
      return {
        error: `Processo "${payload.processo}" não está cadastrado. Selecione um processo existente.`,
      }
    }
    processoNome = processo.nome
  }

  return {
    marca: marca.nome,
    celula: celula.nome,
    processo: processoNome,
    produto: produto.nome,
    valorUnitario: Number(produto.valorUnitario) || 0,
  }
}

router.get('/', async (req, res, next) => {
  try {
    const repo = AppDataSource.getRepository(RegistroEntity)
    const qb = repo.createQueryBuilder('r').orderBy('r.id', 'DESC')

    const { tipo, marca, celula, processo, cracha, produto, page, limit } = req.query
    if (tipo) qb.andWhere('LOWER(r.tipo) = LOWER(:tipo)', { tipo: String(tipo) })
    if (marca) qb.andWhere('LOWER(r.marca) = LOWER(:marca)', { marca: String(marca) })
    if (celula) qb.andWhere('LOWER(r.celula) = LOWER(:celula)', { celula: String(celula) })
    if (processo) qb.andWhere('LOWER(r.processo) = LOWER(:processo)', { processo: String(processo) })
    if (cracha) {
      qb.andWhere('(TRIM(r.cracha) = :cracha OR TRIM(r.matricula) = :cracha)', {
        cracha: String(cracha).trim(),
      })
    }
    if (produto) {
      qb.andWhere('LOWER(r.produto) LIKE LOWER(:produto)', {
        produto: `%${String(produto)}%`,
      })
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 500, 1), 2000)

    if (page !== undefined) {
      const parsedPage = Math.max(Number(page) || 1, 1)
      qb.skip((parsedPage - 1) * parsedLimit).take(parsedLimit)
      const [rows, total] = await qb.getManyAndCount()
      return res.status(200).json({
        data: rows.map(formatRegistro),
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages: Math.ceil(total / parsedLimit),
        },
      })
    }

    const rows = await qb.take(parsedLimit).getMany()
    return res.status(200).json(rows.map(formatRegistro))
  } catch (err) {
    return next(err)
  }
})

router.post('/', postRegistroLimiter, async (req, res, next) => {
  try {
    const payload = buildRegistroPayload(req.body || {})
    const validationError = validateRegistro(payload)
    if (validationError) {
      return res.status(400).json({ message: validationError })
    }

    const resolved = await resolveRegisteredEntities(payload)
    if (resolved.error) {
      return res.status(400).json({ message: resolved.error })
    }

    payload.marca = resolved.marca
    payload.celula = resolved.celula
    payload.processo = resolved.processo
    payload.produto = resolved.produto
    payload.valorUnitario = resolved.valorUnitario
    payload.valorTotal = Number((payload.qtd * resolved.valorUnitario).toFixed(4))

    // Identifica o operador no schema legado `colaborador` (matrícula / crachá / RFID)
    const colab = await identificarColaborador(payload.cracha)
    if (colab) {
      payload.matricula = colab.matricula || payload.matricula || payload.cracha
      if (colab.nome) {
        payload.nome = colab.nome
      }
    } else if (!payload.matricula) {
      payload.matricula = payload.cracha
    }

    const repo = AppDataSource.getRepository(RegistroEntity)
    const created = repo.create(payload)
    const saved = await repo.save(created)

    return res.status(201).json(formatRegistro(saved))
  } catch (err) {
    return next(err)
  }
})

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'ID inválido.' })
    }

    const repo = AppDataSource.getRepository(RegistroEntity)
    const existing = await repo.findOne({ where: { id } })
    if (!existing) {
      return res.status(404).json({ message: 'Registro não encontrado.' })
    }

    const updatedPayload = buildRegistroPayload(req.body || {}, existing)
    const validationError = validateRegistro(updatedPayload)
    if (validationError) {
      return res.status(400).json({ message: validationError })
    }

    const resolved = await resolveRegisteredEntities(updatedPayload)
    if (resolved.error) {
      return res.status(400).json({ message: resolved.error })
    }

    updatedPayload.marca = resolved.marca
    updatedPayload.celula = resolved.celula
    updatedPayload.processo = resolved.processo
    updatedPayload.produto = resolved.produto
    updatedPayload.valorUnitario = resolved.valorUnitario
    updatedPayload.valorTotal = Number((updatedPayload.qtd * resolved.valorUnitario).toFixed(4))

    if (req.body?.cracha && req.body.cracha !== existing.cracha) {
      const colab = await identificarColaborador(updatedPayload.cracha)
      if (colab) {
        updatedPayload.matricula = colab.matricula || updatedPayload.cracha
        if (colab.nome) updatedPayload.nome = colab.nome
      }
    }

    repo.merge(existing, updatedPayload)
    const saved = await repo.save(existing)

    return res.status(200).json(formatRegistro(saved))
  } catch (err) {
    return next(err)
  }
})

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'ID inválido.' })
    }

    const repo = AppDataSource.getRepository(RegistroEntity)
    const existing = await repo.findOne({ where: { id } })
    if (!existing) {
      return res.status(404).json({ message: 'Registro não encontrado.' })
    }

    await repo.remove(existing)
    return res.status(200).json({ message: 'Lançamento excluído com sucesso.' })
  } catch (err) {
    return next(err)
  }
})

export default router
