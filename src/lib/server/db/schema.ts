import { relations } from 'drizzle-orm';
import { pgTable, serial, integer, text, timestamp, boolean, index } from 'drizzle-orm/pg-core';
import { user } from './auth.schema';

export const task = pgTable('task', {
	id: serial('id').primaryKey(),
	title: text('title').notNull(),
	priority: integer('priority').notNull().default(1)
});

export const waitlist = pgTable('waitlist', {
	id: serial('id').primaryKey(),
	name: text('name'),
	email: text('email').notNull().unique(),
	phone: text('phone'),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const waitlistEmails = pgTable('waitlist_emails', {
	id: serial('id').primaryKey(),
	email: text('email').notNull(),
	noticeType: text('notice_type'),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const clients = pgTable(
	'clients',
	{
		id: text('id').primaryKey(),
		ownerKey: text('owner_key').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		pan: text('pan'),
		gstin: text('gstin'),
		tan: text('tan'),
		entityType: text('entity_type').default('Private Limited').notNull(),
		financialYear: text('financial_year').default('FY 2025-26').notNull(),
		notes: text('notes'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at')
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(table) => [index('clients_ownerKey_idx').on(table.ownerKey)]
);

export const documents = pgTable(
	'documents',
	{
		id: text('id').primaryKey(),
		ownerKey: text('owner_key').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
		type: text('type').notNull(),
		subType: text('sub_type'),
		title: text('title').notNull(),
		filename: text('filename').notNull(),
		status: text('status').notNull().default('draft'),
		isPinned: boolean('is_pinned').notNull().default(false),
		model: text('model').default('GPT-4o Mini'),
		inputText: text('input_text'),
		summary: text('summary'),
		content: text('content').notNull(),
		htmlContent: text('html_content'),
		structuredData: text('structured_data'),
		wordCount: integer('word_count').notNull().default(0),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at')
			.notNull()
			.defaultNow()
			.$onUpdate(() => new Date())
	},
	(table) => [
		index('documents_ownerKey_idx').on(table.ownerKey),
		index('documents_clientId_idx').on(table.clientId),
		index('documents_type_idx').on(table.type)
	]
);

export const documentVersions = pgTable(
	'document_versions',
	{
		id: text('id').primaryKey(),
		documentId: text('document_id')
			.notNull()
			.references(() => documents.id, { onDelete: 'cascade' }),
		versionNumber: integer('version_number').notNull(),
		content: text('content').notNull(),
		changeSummary: text('change_summary'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [index('documentVersions_documentId_idx').on(table.documentId)]
);

export const chatMessages = pgTable(
	'chat_messages',
	{
		id: text('id').primaryKey(),
		documentId: text('document_id')
			.notNull()
			.references(() => documents.id, { onDelete: 'cascade' }),
		role: text('role').notNull(),
		content: text('content').notNull(),
		attachmentName: text('attachment_name'),
		thoughtSteps: text('thought_steps'),
		diffStats: text('diff_stats'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [index('chatMessages_documentId_idx').on(table.documentId)]
);

export const usageEvents = pgTable(
	'usage_events',
	{
		id: text('id').primaryKey(),
		ownerKey: text('owner_key').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		action: text('action').notNull(),
		model: text('model').notNull().default('GPT-4o Mini'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [
		index('usageEvents_ownerKey_idx').on(table.ownerKey),
		index('usageEvents_createdAt_idx').on(table.createdAt)
	]
);

export const auditLogs = pgTable(
	'audit_logs',
	{
		id: text('id').primaryKey(),
		ownerKey: text('owner_key').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		actorName: text('actor_name').notNull().default('Workspace User'),
		action: text('action').notNull(),
		targetType: text('target_type').notNull(),
		targetId: text('target_id'),
		targetTitle: text('target_title'),
		details: text('details'),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [
		index('auditLogs_ownerKey_idx').on(table.ownerKey),
		index('auditLogs_createdAt_idx').on(table.createdAt)
	]
);

export const firms = pgTable('firms', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	frn: text('frn'),
	address: text('address'),
	partnerName: text('partner_name'),
	membershipNo: text('membership_no'),
	letterheadTagline: text('letterhead_tagline'),
	ownerUserId: text('owner_user_id')
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' }),
	createdAt: timestamp('created_at').notNull().defaultNow()
});

export const firmMembers = pgTable(
	'firm_members',
	{
		id: text('id').primaryKey(),
		firmId: text('firm_id')
			.notNull()
			.references(() => firms.id, { onDelete: 'cascade' }),
		email: text('email').notNull(),
		userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
		role: text('role').notNull().default('article'), // "partner" | "manager" | "article"
		status: text('status').notNull().default('invited'), // "active" | "invited"
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [
		index('firmMembers_firmId_idx').on(table.firmId),
		index('firmMembers_email_idx').on(table.email)
	]
);

export const clientsRelations = relations(clients, ({ many }) => ({
	documents: many(documents)
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
	client: one(clients, {
		fields: [documents.clientId],
		references: [clients.id]
	}),
	versions: many(documentVersions),
	messages: many(chatMessages)
}));

export const documentVersionsRelations = relations(documentVersions, ({ one }) => ({
	document: one(documents, {
		fields: [documentVersions.documentId],
		references: [documents.id]
	})
}));

export const chatMessagesRelations = relations(chatMessages, ({ one }) => ({
	document: one(documents, {
		fields: [chatMessages.documentId],
		references: [documents.id]
	})
}));

export * from './auth.schema';
