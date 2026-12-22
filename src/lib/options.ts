import type { CredentialKind, Environment, HttpMethod, ProjectType } from "./types";

export const ENVIRONMENTS: { id: Environment; label: string }[] = [
  { id: "production", label: "Production" },
  { id: "staging", label: "Staging" },
  { id: "development", label: "Development" },
];

export const PROJECT_TYPES: { id: ProjectType; label: string }[] = [
  { id: "api_service", label: "API service" },
  { id: "web_app", label: "Web app backend" },
  { id: "mobile_backend", label: "Mobile app backend" },
  { id: "microservice", label: "Microservice" },
  { id: "other", label: "Other" },
];

export const METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

export const CREDENTIAL_KINDS: { id: CredentialKind; label: string; hint: string }[] = [
  { id: "bearer", label: "Bearer token", hint: "Sent as Authorization: Bearer <token>" },
  { id: "header", label: "API key header", hint: "Sent in a header you name, like X-API-Key" },
  { id: "basic", label: "Username and password", hint: "HTTP Basic authentication" },
];

export const INTERVALS = [60, 120, 300, 600, 900, 1800, 3600, 21600, 86400];
