import { env } from '../../config/env.js'

export class AddProcessosAndRegistroProcesso1732632000000 {
  name = 'AddProcessosAndRegistroProcesso1732632000000'

  async up(queryRunner) {
    const s = `"${env.dbSchema}"`
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS ${s}.processos (
        id SERIAL PRIMARY KEY,
        nome VARCHAR(120) NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    await queryRunner.query(`
      ALTER TABLE ${s}.registros ADD COLUMN IF NOT EXISTS processo VARCHAR(120) NULL
    `)
  }

  async down(queryRunner) {
    const s = `"${env.dbSchema}"`
    await queryRunner.query(`ALTER TABLE ${s}.registros DROP COLUMN IF EXISTS processo`)
    await queryRunner.query(`DROP TABLE IF EXISTS ${s}.processos`)
  }
}
