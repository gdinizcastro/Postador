// Administradores do site (ADMIN_EMAILS). Módulo leve, sem banco nem login, para poder ser usado em qualquer lugar.
import { env } from "./env";

export const adminEmails = () =>
  env.ADMIN_EMAILS.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isAdminEmail = (email: string | null | undefined) =>
  !!email && adminEmails().includes(email.toLowerCase());
