import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router";
import { PublicLayout } from "./components/PublicLayout";
import { Skeleton, ToastProvider } from "./components/ui";
import { AuthProvider } from "./lib/auth";
import { Account } from "./pages/public/Account";
import { Contact } from "./pages/public/Contact";
import { Features } from "./pages/public/Features";
import { Home } from "./pages/public/Home";
import { HowItWorks } from "./pages/public/HowItWorks";
import { Medicines } from "./pages/public/Medicines";
import { NotFound } from "./pages/public/NotFound";
import { Pharmacies } from "./pages/public/Pharmacies";
import { Profile } from "./pages/public/Profile";
import { Login, Register } from "./pages/public/SignIn";
import "./styles.css";

const Dashboard = lazy(() => import("./pages/app/Dashboard"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route index element={<Home />} />
              <Route path="features" element={<Features />} />
              <Route path="how-it-works" element={<HowItWorks />} />
              <Route path="pharmacies" element={<Pharmacies />} />
              <Route path="pharmacies/:slug" element={<Profile />} />
              <Route path="medicines" element={<Medicines />} />
              <Route path="contact" element={<Contact />} />
              <Route path="login" element={<Login />} />
              <Route path="register" element={<Register />} />
              <Route path="account" element={<Account />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="app/*" element={<Suspense fallback={<Skeleton rows={8} />}><Dashboard /></Suspense>} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
