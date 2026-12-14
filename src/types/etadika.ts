export type UserRole = 'super_admin' | 'agency_admin' | 'center_admin' | 'user';

export type AppModule =
  | 'dashboard'
  | 'centers'
  | 'users'
  | 'documents'
  | 'news'
  | 'activities'
  | 'chat'
  | 'reports'
  | 'settings';

export interface UserProfile {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  permissions: string[];
  assignedCenterId: number | null;
  assignedDistrict: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface TadikaCenter {
  id: number;
  code: string;
  nameTh: string;
  nameAr: string | null;
  mosqueName: string;
  province: string;
  district: string;
  subdistrict: string;
  village: string | null;
  address: string | null;
  directorName: string;
  phone: string | null;
  email: string | null;
  establishedDate: string | null;
  status: 'active' | 'inactive' | 'pending_verification';
  dataSubmitted: boolean;
  studentCount: number;
  teacherCount: number;
  agencyName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TadikaDocument {
  id: number;
  docNumber: string;
  title: string;
  category: string;
  academicYear: string;
  centerId: number | null;
  visibleTo: string;
  publisher: string | null;
  description: string | null;
  fileName: string | null;
  fileType: string | null;
  fileMime: string | null;
  fileSize: number | null;
  documentDate: string;
  downloads: number;
  isStarred: boolean;
  uploadedByUserId: number | null;
  createdAt: string;
}

export interface TadikaNews {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  imageUrl: string | null;
  attachmentName: string | null;
  hasAttachment?: boolean;
  publishDate: string;
  isPublished: boolean;
  showOnDashboard: boolean;
  centerId: number | null;
  createdAt: string;
}

export interface TadikaActivity {
  id: number;
  title: string;
  type: 'กิจกรรม' | 'โครงการ';
  category: string;
  startDate: string;
  endDate: string | null;
  location: string;
  description: string;
  participantsCount: number;
  budget: number;
  status: 'planned' | 'ongoing' | 'completed';
  outcomeReport: string | null;
  photoUrl: string | null;
  galleryUrls?: string[];
  centerId: number | null;
  createdAt: string;
}

export interface ChatMessage {
  id: number;
  centerId: number;
  senderUserId: number | null;
  senderName: string;
  senderRole: 'admin' | 'center';
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatThread {
  centerId: number;
  code: string;
  nameTh: string;
  district: string;
  lastMessage: string | null;
  lastMessageAt: string | null;
  unreadCount: number;
}

export interface TadikaNotification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'urgent';
  isRead: boolean;
  linkModule: AppModule | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorName: string;
  entityType: string;
  entityId: string | null;
  action: string;
  details: string;
  createdAt: string;
}

export interface LoginLogEntry {
  id: number;
  userId: number;
  usernameOrEmail: string;
  role: string;
  method: string;
  ipAddress: string | null;
  createdAt: string;
}

export interface GeneralSettings {
  systemName: string;
  systemSubtitle: string;
  agencyName: string;
  academicYear: string;
  logoUrl: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface DistrictSetting {
  name: string;
  enabled?: boolean;
  subdistricts: string[];
}

export interface ProvinceSetting {
  name: string;
  enabled?: boolean;
  districts: DistrictSetting[];
}

export interface LocationsSettings {
  provinces: ProvinceSetting[];
}

