import type { components } from "./api-types";

type S = components["schemas"];

export type Me = S["MeOut"];
export type Workspace = S["WorkspaceOut"];
export type Role = S["Role"];
export type Dashboard = S["Dashboard"];
export type ProjectHealth = S["ProjectHealth"];
export type SeriesPoint = S["SeriesPoint"];
export type StatusChange = S["StatusChangeOut"];
export type Project = S["ProjectOut"];
export type ProjectCreate = S["ProjectCreate"];
export type ProjectUpdate = S["ProjectUpdate"];
export type Environment = S["Environment"];
export type ProjectType = S["ProjectType"];
export type Endpoint = S["EndpointOut"];
export type EndpointCreate = S["EndpointCreate"];
export type HttpMethod = S["HttpMethod"];
export type ImportPreview = S["ImportPreview"];
export type PreviewEndpoint = S["PreviewEndpoint"];
export type ImportResult = S["ImportResult"];
export type ImportSource = S["ImportSourceOut"];
export type Monitor = S["MonitorOut"];
export type MonitorDetail = S["MonitorDetail"];
export type MonitorUpdate = S["MonitorUpdate"];
export type CheckResult = S["CheckResultOut"];
export type CheckNowResult = S["CheckNowResult"];
export type History = S["History"];
export type HistoryBucket = S["HistoryBucket"];
export type Credential = S["CredentialOut"];
export type CredentialCreate = S["CredentialCreate"];
export type CredentialKind = S["CredentialKind"];
export type Incident = S["IncidentOut"];
export type IncidentDetail = S["IncidentDetail"];
export type NotificationSettings = S["NotificationSettingsOut"];
export type NotificationSettingsUpdate = S["NotificationSettingsUpdate"];
export type Delivery = S["DeliveryOut"];
export type SystemHealth = S["SystemHealth"];
export type SystemComponent = S["SystemComponentOut"];

export type Page<T> = { items: T[]; total: number; page: number; page_size: number };
export type Status = Monitor["status"];
export type GmailSender = S["GmailSender"];
export type BrevoSender = S["BrevoSender"];
export type BulkResolveResult = S["BulkResolveResult"];
export type Report = S["Report"];
export type ReportRow = S["ReportRow"];

// Platform admin area
export type AdminOverview = S["AdminOverview"];
export type AdminUser = S["AdminUser"];
export type AdminUserDetail = S["AdminUserDetail"];
export type AdminProject = S["AdminProject"];
export type AdminWorkspace = S["AdminWorkspace"];
export type Activity = S["ActivityOut"];
export type UserCreate = S["UserCreate"];
export type UserUpdate = S["UserUpdate"];
