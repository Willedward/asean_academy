/**
 * The admin page a request asked for. Layouts cannot see the URL, so the proxy passes it on,
 * and a signed-out visitor returns to the same admin page after signing in.
 */
export const ADMIN_PATH_HEADER = "x-nextscholar-admin-path";

export function isAdminPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
