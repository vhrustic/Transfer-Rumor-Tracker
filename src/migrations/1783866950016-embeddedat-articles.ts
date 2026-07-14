import { MigrationInterface, QueryRunner } from "typeorm";

export class Migrations1783866950016 implements MigrationInterface {
    name = 'Migrations1783866950016'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "articles" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" character varying NOT NULL, "title" character varying NOT NULL, "content" text NOT NULL, "publishedAt" TIMESTAMP WITH TIME ZONE NOT NULL, "url" character varying, "fetchedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0a6e2c450d83e0b6052c2793334" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "articles"`);
    }

}
