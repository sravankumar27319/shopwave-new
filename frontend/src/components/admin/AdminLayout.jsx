import { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Boxes,
  ShoppingCart,
  CreditCard,
  Users,
  Sparkles,
  BarChart3,
  ClipboardList,
  Menu,
  X,
  ExternalLink,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const ADMIN_NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/products", label: "Products", icon: Package },
  { to: "/admin/categories", label: "Categories", icon: FolderTree },
  { to: "/admin/inventory", label: "Inventory", icon: Boxes },
  { to: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { to: "/admin/payments", label: "Payments", icon: CreditCard },
  { to: "/admin/customers", label: "Customers", icon: Users },
  { to: "/admin/homepage", label: "Homepage", icon: Sparkles },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/logs", label: "Activity Logs", icon: ClipboardList },
];

export default function AdminLayout({ title, subtitle, actions, children }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="px-4 py-5 border-b border-stone-800">
        <Link to="/admin" className="flex items-center gap-2.5 text-white">
          <div className="w-8 h-8 rounded-md bg-amber-600 flex items-center justify-center font-semibold text-sm">
            SW
          </div>
          <div>
            <div className="font-semibold text-sm tracking-wide">ShopWave</div>
            <div className="text-[10px] uppercase tracking-widest text-amber-400 font-medium">
              Admin Portal
            </div>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {ADMIN_NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileNavOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 text-xs font-medium rounded-md transition-colors ${
                isActive
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-stone-300 hover:bg-stone-900 hover:text-white"
              }`
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-stone-800 space-y-2">
        <Link
          to="/"
          className="flex items-center gap-2.5 px-3 py-2 text-xs text-stone-300 hover:bg-stone-900 hover:text-white rounded-md transition-colors"
        >
          <ExternalLink size={14} />
          <span>View Storefront</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-300 hover:bg-stone-900 hover:text-rose-200 rounded-md transition-colors"
        >
          <LogOut size={14} />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-stone-100 flex">
      {/* Desktop Dark Admin Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-stone-950 text-stone-200 flex-none sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-stone-200 px-4 sm:px-8 py-4 sticky top-0 z-30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 border border-stone-200 rounded-md bg-white text-stone-700"
                aria-label="Open admin menu"
              >
                <Menu size={18} />
              </button>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-semibold text-stone-900 tracking-tight">
                    {title}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-stone-900 text-amber-300 rounded-full">
                    <ShieldCheck size={11} />
                    Admin
                  </span>
                </div>
                {subtitle && <p className="text-xs sm:text-sm text-stone-500 mt-0.5">{subtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {actions}
              {user && (
                <div className="hidden md:flex items-center gap-2 pl-3 border-l border-stone-200 text-xs text-stone-600">
                  <span className="font-medium text-stone-900">{user.name}</span>
                  <span className="text-stone-400">({user.email})</span>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-stone-950/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative w-64 h-full bg-stone-950 text-stone-200 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-4 p-1.5 text-stone-400 hover:text-white"
              aria-label="Close admin menu"
            >
              <X size={18} />
            </button>
            {navContent}
          </div>
        </div>
      )}
    </div>
  );
}
