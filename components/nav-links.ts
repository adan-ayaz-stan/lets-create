// components/nav-links.ts
export type NavItem = {
  name: string
  href: string
}

export const SHARED_NAV_ITEMS: NavItem[] = [
  { name: "Projects", href: "/projects" },
  { name: "Pricing", href: "/pricing" },
  { name: "Changelog", href: "/changelog" },
  { name: "Blog", href: "/blog" },
]

export function isNavItemActive(pathname: string, href: string) {
  if (href === "/projects") {
    return pathname === "/projects" || pathname.startsWith("/generation")
  }

  return pathname === href
}
