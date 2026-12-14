import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const centers = pgTable('centers', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  nameTh: text('name_th').notNull(),
  nameAr: text('name_ar'),
  mosqueName: text('mosque_name').notNull(),
  province: text('province').notNull(),
  district: text('district').notNull(),
  subdistrict: text('subdistrict').notNull(),
  village: text('village'),
  address: text('address'),
  directorName: text('director_name').notNull(),
  phone: text('phone'),
  email: text('email'),
  establishedDate: text('established_date'),
  status: text('status').notNull().default('active'), // active | inactive | pending_verification
  dataSubmitted: boolean('data_submitted').notNull().default(true),
  studentCount: integer('student_count').notNull().default(0),
  teacherCount: integer('teacher_count').notNull().default(0),
  agencyName: text('agency_name').default('สำนักงานการศึกษาเอกชนจังหวัด'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  username: text('username').unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone'),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('user'), // super_admin | agency_admin | center_admin | user
  permissions: jsonb('permissions').$type<string[]>().default([]),
  assignedCenterId: integer('assigned_center_id').references(() => centers.id, {
    onDelete: 'set null',
  }),
  assignedDistrict: text('assigned_district'),
  isActive: boolean('is_active').notNull().default(true),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const loginLogs = pgTable('login_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  usernameOrEmail: text('username_or_email').notNull(),
  role: text('role').notNull(),
  method: text('method').notNull(), // google | password | bootstrap
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const documents = pgTable('documents', {
  id: serial('id').primaryKey(),
  docNumber: text('doc_number').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  academicYear: text('academic_year').notNull(),
  centerId: integer('center_id').references(() => centers.id, {
    onDelete: 'set null',
  }),
  visibleTo: text('visible_to').notNull().default('all'), // 'all' | center code
  publisher: text('publisher'),
  description: text('description'),
  fileName: text('file_name'),
  fileType: text('file_type'), // pdf | word | excel | other
  fileMime: text('file_mime'),
  fileSize: integer('file_size'),
  fileContentBase64: text('file_content_base64'),
  documentDate: text('document_date').notNull(),
  downloads: integer('downloads').notNull().default(0),
  isStarred: boolean('is_starred').notNull().default(false),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const news = pgTable('news', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  summary: text('summary').notNull(),
  content: text('content').notNull(),
  imageUrl: text('image_url'),
  attachmentName: text('attachment_name'),
  attachmentBase64: text('attachment_base64'),
  attachmentMime: text('attachment_mime'),
  publishDate: text('publish_date').notNull(),
  isPublished: boolean('is_published').notNull().default(true),
  showOnDashboard: boolean('show_on_dashboard').notNull().default(true),
  centerId: integer('center_id').references(() => centers.id, {
    onDelete: 'set null',
  }),
  authorUserId: integer('author_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activities = pgTable('activities', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  type: text('type').notNull(), // กิจกรรม | โครงการ
  category: text('category').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  location: text('location').notNull(),
  description: text('description').notNull(),
  participantsCount: integer('participants_count').default(0),
  budget: integer('budget').default(0),
  status: text('status').notNull().default('planned'), // planned | ongoing | completed
  outcomeReport: text('outcome_report'),
  photoUrl: text('photo_url'),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().default([]),
  centerId: integer('center_id').references(() => centers.id, {
    onDelete: 'set null',
  }),
  createdByUserId: integer('created_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatMessages = pgTable('chat_messages', {
  id: serial('id').primaryKey(),
  centerId: integer('center_id')
    .references(() => centers.id, { onDelete: 'cascade' })
    .notNull(),
  senderUserId: integer('sender_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').notNull(), // 'admin' | 'center'
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').notNull().default('info'), // info | warning | success | urgent
  targetRole: text('target_role'),
  isRead: boolean('is_read').notNull().default(false),
  linkModule: text('link_module'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  actorName: text('actor_name').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  action: text('action').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const systemSettings = pgTable('system_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const centersRelations = relations(centers, ({ many }) => ({
  users: many(users),
  documents: many(documents),
  news: many(news),
  activities: many(activities),
  chatMessages: many(chatMessages),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  assignedCenter: one(centers, {
    fields: [users.assignedCenterId],
    references: [centers.id],
  }),
  loginLogs: many(loginLogs),
  documents: many(documents),
  news: many(news),
  activities: many(activities),
}));

export const loginLogsRelations = relations(loginLogs, ({ one }) => ({
  user: one(users, {
    fields: [loginLogs.userId],
    references: [users.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  center: one(centers, {
    fields: [documents.centerId],
    references: [centers.id],
  }),
  uploadedBy: one(users, {
    fields: [documents.uploadedByUserId],
    references: [users.id],
  }),
}));

export const newsRelations = relations(news, ({ one }) => ({
  center: one(centers, {
    fields: [news.centerId],
    references: [centers.id],
  }),
  author: one(users, {
    fields: [news.authorUserId],
    references: [users.id],
  }),
}));

export const activitiesRelations = relations(activities, ({ one }) => ({
  center: one(centers, {
    fields: [activities.centerId],
    references: [centers.id],
  }),
  createdBy: one(users, {
    fields: [activities.createdByUserId],
    references: [users.id],
  }),
}));
