import { lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { InstallProvider } from "./context/InstallContext";
import { MotionProvider } from "./context/MotionContext";
import { ThemeProvider } from "./context/ThemeContext";
import { MaybeShell, RequireAdmin, RequireAuth } from "./shell/guards";
import { Shell } from "./shell/Shell";
import { AuthLayout } from "./pages/auth/AuthLayout";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import ForgotPassword from "./pages/auth/ForgotPassword";
import ResetPassword from "./pages/auth/ResetPassword";
import NotFound from "./pages/NotFound";

const Discover = lazy(() => import("./pages/Discover"));
const Categories = lazy(() => import("./pages/Categories"));
const CategoryPage = lazy(() => import("./pages/CategoryPage"));
const Search = lazy(() => import("./pages/Search"));
const AppDetail = lazy(() => import("./pages/AppDetail"));
const Library = lazy(() => import("./pages/Library"));
const Developer = lazy(() => import("./pages/Developer"));
const Publish = lazy(() => import("./pages/Publish"));
const Account = lazy(() => import("./pages/Account"));
const AdminLayout = lazy(() => import("./pages/admin/AdminLayout"));
const AdminOverview = lazy(() => import("./pages/admin/AdminOverview"));
const AdminExports = lazy(() => import("./pages/admin/AdminExports"));
const AdminCategories = lazy(() => import("./pages/admin/AdminCategories"));
const AdminMonitor = lazy(() => import("./pages/admin/AdminMonitor"));

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
      <MotionProvider>
        <AuthProvider>
          <ToastProvider>
            <InstallProvider>
              <Routes>
                <Route element={<AuthLayout />}>
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                </Route>
                <Route element={<RequireAuth />}>
                  <Route element={<Shell />}>
                    <Route path="/" element={<Discover />} />
                    <Route path="/categories" element={<Categories />} />
                    <Route path="/category/:id" element={<CategoryPage />} />
                    <Route path="/search" element={<Search />} />
                    <Route path="/apps/:id" element={<AppDetail />} />
                    <Route path="/apps/:id/edit" element={<Publish />} />
                    <Route path="/library" element={<Library />} />
                    <Route path="/developer" element={<Developer />} />
                    <Route path="/publish" element={<Publish />} />
                    <Route path="/account" element={<Account />} />
                    <Route element={<RequireAdmin />}>
                      <Route path="/admin" element={<AdminLayout />}>
                        <Route index element={<AdminOverview />} />
                        <Route path="exports" element={<AdminExports />} />
                        <Route path="categories" element={<AdminCategories />} />
                        <Route path="monitor" element={<Navigate to="/monitor" replace />} />
                      </Route>
                      <Route path="/monitor" element={<AdminMonitor />} />
                    </Route>
                  </Route>
                </Route>
                <Route element={<MaybeShell />}>
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </InstallProvider>
          </ToastProvider>
        </AuthProvider>
      </MotionProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
