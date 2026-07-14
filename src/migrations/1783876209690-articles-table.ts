import { MigrationInterface, QueryRunner } from "typeorm";

export class Migrations1783876209690 implements MigrationInterface {
    name = 'Migrations1783876209690'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "articles" ADD "embeddedAt" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "articles" DROP COLUMN "embeddedAt"`);
    }

}
