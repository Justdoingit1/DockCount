import {sqliteTable, text, integer, blob, index} from 'drizzle-orm/sqlite-core';
export const visits=sqliteTable('visits',{key:text('key').primaryKey(), expires:integer('expires').notNull(), revision:integer('revision').notNull(), data:text('data').notNull()}, t=>[index('expiry').on(t.expires)]);
export const photos=sqliteTable('photos',{id:text('id').primaryKey(),owner:text('owner').notNull().references(()=>visits.key,{onDelete:'cascade'}),content:blob('content').notNull()}, t=>[index('by_visit').on(t.owner)]);
