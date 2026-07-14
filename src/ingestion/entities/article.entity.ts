import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity('articles')
export class Article {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  source: string;

  @Column()
  title: string;

  @Column('text')
  content: string;

  @Column({ type: 'timestamptz' })
  publishedAt: Date;

  @Column({ nullable: true })
  url: string;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  fetchedAt: Date;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  embeddedAt: Date;
}
