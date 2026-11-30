import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

const ShowcasePage = lazy(() => import('./pages/ShowcasePage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));

function MinimalFallback() {
  return (
    <div className="min-h-screen w-full bg-[#060204] text-[#DFC292] flex items-center justify-center">
      <span className="text-[11px] tracking-[0.38em] uppercase">XII E IPS</span>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<MinimalFallback />}>
        <Routes>
          <Route path="/" element={<ShowcasePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
