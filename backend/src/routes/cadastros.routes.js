import { Router } from 'express'
import { AppDataSource } from '../database/data-source.js'
import { CelulaEntity } from '../database/entities/CelulaEntity.js'
import { MarcaEntity } from '../database/entities/MarcaEntity.js'
import { ProcessoEntity } from '../database/entities/ProcessoEntity.js'
import { ProdutoEntity } from '../database/entities/ProdutoEntity.js'
import { RegistroEntity } from '../database/entities/RegistroEntity.js'
import { requireAdmin, requireAuth } from '../middlewares/auth.js'
import {
  deleteBrandLogoFile,
  normalizeStoredLogoUrl,
  saveBrandLogoFile,
  uploadLogoMiddleware,
} from '../services/logoStorageService.js'

const router = Router()

async function countRegistrosByField(field, value) {
  return AppDataSource.getRepository(RegistroEntity)
    .createQueryBuilder('r')
    .where(`UPPER(r.${field}) = UPPER(:value)`, { value: String(value || '').trim() })
    .getCount()
}

async function hasAnyRegistros() {
  return (await AppDataSource.getRepository(RegistroEntity).count()) > 0
}

// --- MARCAS ---
router.get('/marcas', async (_req, res, next) => {
  try {
    const rows = await AppDataSource.getRepository(MarcaEntity).find({
      order: { nome: 'ASC' },
    })
    return res.status(200).json(
      rows.map((m) => ({
        id: m.id,
        nome: m.nome,
        logoUrl: normalizeStoredLogoUrl(m.logoDataUrl),
      })),
    )
  } catch (err) {
    return next(err)
  }
})

router.post('/marcas', requireAuth, requireAdmin, uploadLogoMiddleware, async (req, res, next) => {
  try {
    const nome = String(req.body?.nome || '')
      .trim()
      .toUpperCase()
    if (!nome) return res.status(400).json({ message: 'Nome da marca é obrigatório.' })

    const repo = AppDataSource.getRepository(MarcaEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (existing) return res.status(409).json({ message: 'Esta marca já está cadastrada.' })

    let logoUrl = null
    if (req.file) {
      logoUrl = await saveBrandLogoFile(nome, req.file)
    }

    const created = repo.create({
      nome,
      logoDataUrl: logoUrl,
    })
    const saved = await repo.save(created)
    return res.status(201).json({
      id: saved.id,
      nome: saved.nome,
      logoUrl: normalizeStoredLogoUrl(saved.logoDataUrl),
    })
  } catch (err) {
    return next(err)
  }
})

router.put(
  '/marcas/:nome/logo',
  requireAuth,
  requireAdmin,
  uploadLogoMiddleware,
  async (req, res, next) => {
    try {
      const nome = decodeURIComponent(req.params.nome).trim().toUpperCase()
      const repo = AppDataSource.getRepository(MarcaEntity)
      const existing = await repo.findOne({ where: { nome } })
      if (!existing) return res.status(404).json({ message: 'Marca não encontrada.' })

      if (!req.file) {
        return res.status(400).json({
          message: 'Envie um arquivo de imagem válido para a logo (PNG, JPG, WEBP ou GIF).',
        })
      }

      const newLogoUrl = await saveBrandLogoFile(nome, req.file)
      const oldLogoUrl = existing.logoDataUrl
      existing.logoDataUrl = newLogoUrl
      const saved = await repo.save(existing)
      await deleteBrandLogoFile(oldLogoUrl)

      return res.status(200).json({
        id: saved.id,
        nome: saved.nome,
        logoUrl: normalizeStoredLogoUrl(saved.logoDataUrl),
      })
    } catch (err) {
      return next(err)
    }
  },
)

router.delete('/marcas/:nome/logo', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = decodeURIComponent(req.params.nome).trim().toUpperCase()
    const repo = AppDataSource.getRepository(MarcaEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (!existing) return res.status(404).json({ message: 'Marca não encontrada.' })

    const vinculados = await countRegistrosByField('marca', existing.nome)
    if (vinculados > 0) {
      return res.status(409).json({
        message: `Não é possível excluir a marca "${existing.nome}" pois existem ${vinculados} lançamento(s) vinculado(s).`,
      })
    }

    const oldLogoUrl = existing.logoDataUrl
    existing.logoDataUrl = null
    const saved = await repo.save(existing)
    await deleteBrandLogoFile(oldLogoUrl)

    return res.status(200).json({ id: saved.id, nome: saved.nome, logoUrl: null })
  } catch (err) {
    return next(err)
  }
})

router.delete('/marcas/:nome', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = decodeURIComponent(req.params.nome).trim().toUpperCase()
    const repo = AppDataSource.getRepository(MarcaEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (!existing) return res.status(404).json({ message: 'Marca não encontrada.' })

    const vinculados = await countRegistrosByField('marca', existing.nome)
    if (vinculados > 0) {
      return res.status(409).json({
        message: `Não é possível excluir a marca "${existing.nome}" pois existem ${vinculados} lançamento(s) vinculado(s).`,
      })
    }

    const oldLogoUrl = existing.logoDataUrl
    await repo.remove(existing)
    await deleteBrandLogoFile(oldLogoUrl)
    return res.status(200).json({ message: 'Marca removida com sucesso.' })
  } catch (err) {
    return next(err)
  }
})

router.post('/marcas/importar', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const itens = Array.isArray(req.body?.itens) ? req.body.itens : []
    const substituir = Boolean(req.body?.substituir)
    const repo = AppDataSource.getRepository(MarcaEntity)

    if (substituir) {
      if (await hasAnyRegistros()) {
        return res.status(409).json({
          message:
            'Não é possível substituir toda a lista enquanto existirem lançamentos registrados. Desmarque a opção de substituir.',
        })
      }
      const anteriores = await repo.find()
      for (const m of anteriores) {
        await deleteBrandLogoFile(m.logoDataUrl)
      }
    }

    const result = await AppDataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(MarcaEntity)
      if (substituir) {
        await txRepo.clear()
      }

      const atuais = await txRepo.find()
      const set = new Set(atuais.map((m) => m.nome.toUpperCase()))
      const novos = []
      let ignorados = 0

      for (const raw of itens) {
        const nome = String(raw || '')
          .trim()
          .toUpperCase()
        if (!nome) continue
        if (set.has(nome)) {
          ignorados++
          continue
        }
        set.add(nome)
        novos.push(txRepo.create({ nome }))
      }

      if (novos.length > 0) {
        await txRepo.save(novos)
      }

      const total = await txRepo.count()
      return { adicionados: novos.length, ignorados, total }
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

// --- CÉLULAS ---
router.get('/celulas', async (_req, res, next) => {
  try {
    const rows = await AppDataSource.getRepository(CelulaEntity).find({
      order: { nome: 'ASC' },
    })
    return res.status(200).json(rows.map((c) => ({ id: c.id, nome: c.nome })))
  } catch (err) {
    return next(err)
  }
})

router.post('/celulas', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = String(req.body?.nome || '')
      .trim()
      .toUpperCase()
    if (!nome) return res.status(400).json({ message: 'Nome da célula é obrigatório.' })

    const repo = AppDataSource.getRepository(CelulaEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (existing) return res.status(409).json({ message: 'Esta célula já está cadastrada.' })

    const saved = await repo.save(repo.create({ nome }))
    return res.status(201).json({ id: saved.id, nome: saved.nome })
  } catch (err) {
    return next(err)
  }
})

router.delete('/celulas/:nome', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = decodeURIComponent(req.params.nome).trim().toUpperCase()
    const repo = AppDataSource.getRepository(CelulaEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (!existing) return res.status(404).json({ message: 'Célula não encontrada.' })

    const vinculados = await countRegistrosByField('celula', existing.nome)
    if (vinculados > 0) {
      return res.status(409).json({
        message: `Não é possível excluir a célula "${existing.nome}" pois existem ${vinculados} lançamento(s) vinculado(s).`,
      })
    }

    await repo.remove(existing)
    return res.status(200).json({ message: 'Célula removida com sucesso.' })
  } catch (err) {
    return next(err)
  }
})

router.post('/celulas/importar', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const itens = Array.isArray(req.body?.itens) ? req.body.itens : []
    const substituir = Boolean(req.body?.substituir)
    const repo = AppDataSource.getRepository(CelulaEntity)

    if (substituir && (await hasAnyRegistros())) {
      return res.status(409).json({
        message:
          'Não é possível substituir toda a lista enquanto existirem lançamentos registrados. Desmarque a opção de substituir.',
      })
    }

    const result = await AppDataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(CelulaEntity)
      if (substituir) {
        await txRepo.clear()
      }

      const atuais = await txRepo.find()
      const set = new Set(atuais.map((c) => c.nome.toUpperCase()))
      const novos = []
      let ignorados = 0

      for (const raw of itens) {
        const nome = String(raw || '')
          .trim()
          .toUpperCase()
        if (!nome) continue
        if (set.has(nome)) {
          ignorados++
          continue
        }
        set.add(nome)
        novos.push(txRepo.create({ nome }))
      }

      if (novos.length > 0) {
        await txRepo.save(novos)
      }

      const total = await txRepo.count()
      return { adicionados: novos.length, ignorados, total }
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

// --- PRODUTOS ---
router.get('/produtos', async (_req, res, next) => {
  try {
    const rows = await AppDataSource.getRepository(ProdutoEntity).find({
      order: { nome: 'ASC' },
    })
    return res.status(200).json(
      rows.map((p) => ({
        id: p.id,
        nome: p.nome,
        valor: Number(p.valorUnitario),
      })),
    )
  } catch (err) {
    return next(err)
  }
})

router.post('/produtos', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = String(req.body?.nome || '').trim()
    const valor = Number(req.body?.valor ?? req.body?.valorUnitario ?? 0)
    if (!nome) return res.status(400).json({ message: 'Nome do produto é obrigatório.' })
    if (!Number.isFinite(valor) || valor < 0) {
      return res.status(400).json({ message: 'Informe um valor válido maior ou igual a zero.' })
    }

    const repo = AppDataSource.getRepository(ProdutoEntity)
    const existing = await repo
      .createQueryBuilder('p')
      .where('LOWER(p.nome) = LOWER(:nome)', { nome })
      .getOne()
    if (existing) {
      return res.status(409).json({ message: 'Já existe um produto com este nome.' })
    }

    const saved = await repo.save(repo.create({ nome, valorUnitario: valor }))
    return res.status(201).json({ id: saved.id, nome: saved.nome, valor: Number(saved.valorUnitario) })
  } catch (err) {
    return next(err)
  }
})

router.delete('/produtos/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id)) return res.status(400).json({ message: 'ID inválido.' })

    const repo = AppDataSource.getRepository(ProdutoEntity)
    const existing = await repo.findOne({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Produto não encontrado.' })

    const vinculados = await countRegistrosByField('produto', existing.nome)
    if (vinculados > 0) {
      return res.status(409).json({
        message: `Não é possível excluir o produto "${existing.nome}" pois existem ${vinculados} lançamento(s) vinculado(s).`,
      })
    }

    await repo.remove(existing)
    return res.status(200).json({ message: 'Produto removido com sucesso.' })
  } catch (err) {
    return next(err)
  }
})

router.post('/produtos/importar', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const itens = Array.isArray(req.body?.itens) ? req.body.itens : []
    const substituir = Boolean(req.body?.substituir)
    const repo = AppDataSource.getRepository(ProdutoEntity)

    if (substituir && (await hasAnyRegistros())) {
      return res.status(409).json({
        message:
          'Não é possível substituir toda a lista enquanto existirem lançamentos registrados. Desmarque a opção de substituir.',
      })
    }

    const result = await AppDataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(ProdutoEntity)
      if (substituir) {
        await txRepo.clear()
      }

      const atuais = await txRepo.find()
      const set = new Set(atuais.map((p) => p.nome.toLowerCase()))
      const novos = []
      let ignorados = 0

      for (const item of itens) {
        const nome = String(item?.nome || '').trim()
        const valor = Number(item?.valor ?? 0)
        if (!nome) continue
        if (set.has(nome.toLowerCase())) {
          ignorados++
          continue
        }
        set.add(nome.toLowerCase())
        novos.push(
          txRepo.create({
            nome,
            valorUnitario: Number.isFinite(valor) && valor >= 0 ? valor : 0,
          }),
        )
      }

      if (novos.length > 0) {
        await txRepo.save(novos)
      }

      const total = await txRepo.count()
      return { adicionados: novos.length, ignorados, total }
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

// --- PROCESSOS ---
router.get('/processos', async (_req, res, next) => {
  try {
    const rows = await AppDataSource.getRepository(ProcessoEntity).find({
      order: { nome: 'ASC' },
    })
    return res.status(200).json(rows.map((p) => ({ id: p.id, nome: p.nome })))
  } catch (err) {
    return next(err)
  }
})

router.post('/processos', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = String(req.body?.nome || '')
      .trim()
      .toUpperCase()
    if (!nome) return res.status(400).json({ message: 'Nome do processo é obrigatório.' })

    const repo = AppDataSource.getRepository(ProcessoEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (existing) return res.status(409).json({ message: 'Este processo já está cadastrado.' })

    const saved = await repo.save(repo.create({ nome }))
    return res.status(201).json({ id: saved.id, nome: saved.nome })
  } catch (err) {
    return next(err)
  }
})

router.delete('/processos/:nome', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const nome = decodeURIComponent(req.params.nome).trim().toUpperCase()
    const repo = AppDataSource.getRepository(ProcessoEntity)
    const existing = await repo.findOne({ where: { nome } })
    if (!existing) return res.status(404).json({ message: 'Processo não encontrado.' })

    const vinculados = await countRegistrosByField('processo', existing.nome)
    if (vinculados > 0) {
      return res.status(409).json({
        message: `Não é possível excluir o processo "${existing.nome}" pois existem ${vinculados} lançamento(s) vinculado(s).`,
      })
    }

    await repo.remove(existing)
    return res.status(200).json({ message: 'Processo removido com sucesso.' })
  } catch (err) {
    return next(err)
  }
})

router.post('/processos/importar', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const itens = Array.isArray(req.body?.itens) ? req.body.itens : []
    const substituir = Boolean(req.body?.substituir)

    if (substituir && (await hasAnyRegistros())) {
      return res.status(409).json({
        message:
          'Não é possível substituir toda a lista enquanto existirem lançamentos registrados. Desmarque a opção de substituir.',
      })
    }

    const result = await AppDataSource.transaction(async (manager) => {
      const txRepo = manager.getRepository(ProcessoEntity)
      if (substituir) {
        await txRepo.clear()
      }

      const atuais = await txRepo.find()
      const set = new Set(atuais.map((p) => p.nome.toUpperCase()))
      const novos = []
      let ignorados = 0

      for (const raw of itens) {
        const nome = String(raw || '')
          .trim()
          .toUpperCase()
        if (!nome) continue
        if (set.has(nome)) {
          ignorados++
          continue
        }
        set.add(nome)
        novos.push(txRepo.create({ nome }))
      }

      if (novos.length > 0) {
        await txRepo.save(novos)
      }

      const total = await txRepo.count()
      return { adicionados: novos.length, ignorados, total }
    })

    return res.status(200).json(result)
  } catch (err) {
    return next(err)
  }
})

export default router
