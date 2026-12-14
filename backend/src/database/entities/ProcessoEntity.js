import { EntitySchema } from 'typeorm'
import { env } from '../../config/env.js'

export const ProcessoEntity = new EntitySchema({
  name: 'Processo',
  tableName: 'processos',
  schema: env.dbSchema,
  columns: {
    id: {
      type: 'int',
      primary: true,
      generated: true,
    },
    nome: {
      type: 'varchar',
      length: 120,
      unique: true,
      nullable: false,
    },
    createdAt: {
      name: 'created_at',
      type: 'timestamptz',
      createDate: true,
    },
    updatedAt: {
      name: 'updated_at',
      type: 'timestamptz',
      updateDate: true,
    },
  },
})
