import { Route, Routes, Navigate } from '@solidjs/router';
import { AuthProvider, useAuth } from './stores/auth';
import { ToastProvider } from './stores/toast';
import Layout from './components/layout/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SuppliersPage from './pages/SuppliersPage';
import ProductsPage from './pages/ProductsPage';
import OrdersPage from './pages/OrdersPage';
import InvoicesPage from './pages/InvoicesPage';
import MessagesPage from './pages/MessagesPage';
import UsersPage from './pages/UsersPage';
import AuditLogsPage from './pages/AuditLogsPage';
import CatalogPage from './pages/CatalogPage';
import SupplierDashboardPage from './pages/SupplierDashboardPage';

function ProtectedRoute(props) {
  const { user } = useAuth();
  if (!user()) return <Navigate href="/login" />;
  return props.children;
}

function RoleRoute(props) {
  const { user } = useAuth();
  if (!user()) return <Navigate href="/login" />;
  if (props.roles && !props.roles.includes(user()?.role)) return <Navigate href="/" />;
  return props.children;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Routes>
          <Route path="/login" component={LoginPage} />
          <Route path="/catalog" component={CatalogPage} />
          <Route path="/" component={() => (
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          )}>
            <Route path="/" component={() => {
              const { user } = useAuth();
              return user()?.role === 'supplier'
                ? <SupplierDashboardPage />
                : <DashboardPage />;
            }} />
            <Route path="/suppliers" component={SuppliersPage} />
            <Route path="/products" component={ProductsPage} />
            <Route path="/orders" component={OrdersPage} />
            <Route path="/invoices" component={InvoicesPage} />
            <Route path="/messages" component={MessagesPage} />
            <Route path="/users" component={() => (
              <RoleRoute roles={['admin']}>
                <UsersPage />
              </RoleRoute>
            )} />
            <Route path="/audit-logs" component={() => (
              <RoleRoute roles={['admin']}>
                <AuditLogsPage />
              </RoleRoute>
            )} />
          </Route>
        </Routes>
      </ToastProvider>
    </AuthProvider>
  );
}
