import { Router } from 'express'
import { requireAuth } from '../middlewares/auth.js'
import { createRateLimiter } from '../middlewares/rateLimit.js'
import { identificarColaborador } from '../services/colaboradorService.js'

const router = Router()
const identificarLimiter = createRateLimiter({ windowMs: 60_000, max: 30 })

router.get('/identificar/:codigo', requireAuth, identificarLimiter, async (req, res, next) => {
  try {
    const codigo = String(req.params.codigo || '').trim()
    if (!codigo) {
      return res.status(400).json({ message: 'Informe matrícula, crachá ou RFID.' })
    }

    const colaborador = await identificarColaborador(codigo)
    if (!colaborador) {
      return res.status(404).json({
        message: 'Colaborador não encontrado para esta matrícula, crachá ou RFID.',
      })
    }

    return res.status(200).json({
      colaborador: {
        matricula: colaborador.matricula,
        nome: colaborador.nome,
        setor: colaborador.setor,
      },
    })
  } catch (err) {
    return next(err)
  }
})

export default router
