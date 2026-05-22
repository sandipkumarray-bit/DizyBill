import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppLayout from './components/layout/AppLayout.jsx';
import { FullPageSpinner } from './components/ui/Spinner.jsx';
import { USER_ROLE } from './constants';

// Auth pages are kept eager so the first paint is fast for unauthenticated visitors.
import LoginPage from './pages/auth/LoginPage.jsx';
import RegisterPage from './pages/auth/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// Heavy pages are lazy-loaded so route navigation only pays for what it shows.
const DashboardPage           = lazy(() => import('./pages/dashboard/DashboardPage.jsx'));
const SuppliersPage           = lazy(() => import('./pages/suppliers/SuppliersPage.jsx'));
const SupplierDetailPage      = lazy(() => import('./pages/suppliers/SupplierDetailPage.jsx'));
const BillsPage               = lazy(() => import('./pages/bills/BillsPage.jsx'));
const BillFormPage            = lazy(() => import('./pages/bills/BillFormPage.jsx'));
const BillDetailPage          = lazy(() => import('./pages/bills/BillDetailPage.jsx'));
const SettingsPage            = lazy(() => import('./pages/settings/SettingsPage.jsx'));
const ProductsPage            = lazy(() => import('./pages/inventory/ProductsPage.jsx'));
const SalesPage               = lazy(() => import('./pages/sales/SalesPage.jsx'));
const SaleFormPage            = lazy(() => import('./pages/sales/SaleFormPage.jsx'));
const PredictionsPage         = lazy(() => import('./pages/predictions/PredictionsPage.jsx'));
const LedgerLocksPage         = lazy(() => import('./pages/locks/LedgerLocksPage.jsx'));
const NotificationsPage       = lazy(() => import('./pages/notifications/NotificationsPage.jsx'));
const SupplierHomePage        = lazy(() => import('./pages/supplier/SupplierHomePage.jsx'));
const LinkedShopkeepersPage   = lazy(() => import('./pages/supplier/LinkedShopkeepersPage.jsx'));
const FindShopkeepersPage     = lazy(() => import('./pages/supplier/FindShopkeepersPage.jsx'));
const SendInvoicePage         = lazy(() => import('./pages/supplier/SendInvoicePage.jsx'));
const SentInvoicesPage        = lazy(() => import('./pages/supplier/SentInvoicesPage.jsx'));
const IncomingLockRequestsPage = lazy(() => import('./pages/supplier/IncomingLockRequestsPage.jsx'));
const GstReportPage           = lazy(() => import('./pages/reports/GstReportPage.jsx'));

function PrivateRoute({ children }) {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PublicOnlyRoute({ children }) {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return children;
  const role = user?.role || user?.roleName;
  return <Navigate to={role === USER_ROLE.SUPPLIER ? '/supplier' : '/dashboard'} replace />;
}

function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  const role = user?.role || user?.roleName || USER_ROLE.SHOPKEEPER;
  if (!roles.includes(role)) {
    return <Navigate to={role === USER_ROLE.SUPPLIER ? '/supplier' : '/dashboard'} replace />;
  }
  return children;
}

function RoleAwareHome() {
  const { user } = useAuth();
  const role = user?.role || user?.roleName;
  return <Navigate to={role === USER_ROLE.SUPPLIER ? '/supplier' : '/dashboard'} replace />;
}

export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
        <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />

        <Route element={<PrivateRoute><AppLayout /></PrivateRoute>}>
          <Route path="/" element={<RoleAwareHome />} />

          {/* Shopkeeper-only routes */}
          <Route path="/dashboard" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><DashboardPage /></RoleRoute>} />
          <Route path="/suppliers" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><SuppliersPage /></RoleRoute>} />
          <Route path="/suppliers/:id" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><SupplierDetailPage /></RoleRoute>} />
          <Route path="/bills" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><BillsPage /></RoleRoute>} />
          <Route path="/bills/new" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><BillFormPage /></RoleRoute>} />
          <Route path="/bills/:id/edit" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><BillFormPage /></RoleRoute>} />
          <Route path="/bills/:id" element={<BillDetailPage />} />
          <Route path="/inventory" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><ProductsPage /></RoleRoute>} />
          <Route path="/sales" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><SalesPage /></RoleRoute>} />
          <Route path="/sales/new" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><SaleFormPage /></RoleRoute>} />
          <Route path="/predictions" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><PredictionsPage /></RoleRoute>} />
          <Route path="/locks" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><LedgerLocksPage /></RoleRoute>} />
          <Route path="/reports/gst" element={<RoleRoute roles={[USER_ROLE.SHOPKEEPER]}><GstReportPage /></RoleRoute>} />

          {/* Supplier-only routes */}
          <Route path="/supplier" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><SupplierHomePage /></RoleRoute>} />
          <Route path="/supplier/invoices" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><SentInvoicesPage /></RoleRoute>} />
          <Route path="/supplier/send-invoice" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><SendInvoicePage /></RoleRoute>} />
          <Route path="/supplier/shopkeepers" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><LinkedShopkeepersPage /></RoleRoute>} />
          <Route path="/supplier/find-shopkeepers" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><FindShopkeepersPage /></RoleRoute>} />
          <Route path="/supplier/locks" element={<RoleRoute roles={[USER_ROLE.SUPPLIER]}><IncomingLockRequestsPage /></RoleRoute>} />

          {/* Shared */}
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/supplier-links" element={<LinkedShopkeepersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
